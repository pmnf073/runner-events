import http from "http";
import https from "https";
import net from "net";
import prisma from "../db.js";
import { isPrivateAddress, publicOnlyLookup } from "./imageExtractor.js";
import { STOP_WORDS, baseName, decodeEntities, words } from "./portugalRunning.js";

// Checks the registration link of an event before the calendar shows it: the
// page must open, be about this event (and this edition) and talk about
// registrations. The result is stored on the event (link* columns); members
// only see links with status "valid" or "confirmed" (set by the staff).

// Some sites drop the connection ("socket hang up") when a client that is not
// a browser sends a browser-like User-Agent (fimdaeuropa.com does), others only
// answer browser-like ones. The plain bot name goes first; the other is tried
// once when the first is refused or the connection is dropped.
const USER_AGENTS = [
  "AlvercaUrbanRunnersBot/1.0 (+https://www.alvercaurbanrunners.pt)",
  "Mozilla/5.0 (compatible; AlvercaUrbanRunnersBot/1.0; +https://www.alvercaurbanrunners.pt)",
];
const TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 5;
const MAX_HTML_BYTES = 2 * 1024 * 1024;
const PAUSE_MS = 1000;
const RECHECK_VALID_MS = 7 * 24 * 60 * 60 * 1000;
const RECHECK_FAILED_MS = 24 * 60 * 60 * 1000;

export const SHOWN_LINK_STATUSES = ["valid", "confirmed"];

// Words that say what kind of race it is, not which race: "Vulcan Trail 2027"
// is identified by "vulcan". Used only when the name has other words.
const GENERIC_WORDS = new Set([
  "trail", "trilho", "trilhos", "corrida", "corridas", "caminhada", "caminhadas", "marcha", "meia", "maratona",
  "half", "marathon", "run", "running", "race", "sky", "skyrace", "ultra", "urban", "urbano", "noturna", "noturno",
  "night", "nocturna", "km", "grande", "premio", "circuito", "challenge", "festival", "solidaria", "solidario",
  "estafetas", "trilhos", "cidade", "vila", "the", "of", "and",
]);

const REGISTRATION = /\binscri[cç]|\binscrev|\binscricao|\binscricoes|\bregisto\b|\bregistration|\bregister\b|\bsign ?up\b|\bbilhete|\btickets?\b|\binscriptions?\b/i;
const CLOSED = /inscri\w*\s+(?:estao\s+|est[aã]o\s+)?(?:encerrad|fechad|esgotad)|\besgotad[oa]s?\b|sold ?out|registration (?:is )?closed/i;
const OPEN = /inscri\w*\s+(?:estao\s+)?abert|\babert[ao]s?\b|inscreva-se|inscreve-te|register now|sign up now|registration (?:is )?open/i;
// "© 2026" in the footer says nothing about the edition.
const COPYRIGHT_YEAR = /(?:©|&copy;|copyright|\(c\))\s*(?:20\d\d\s*[-–]\s*)?20\d\d/gi;

// Every web address the event points to, in the order they are tried: the
// location first (TeamUp events carry the race page there), then the URL field.
export function registrationCandidates(event) {
  const list = [];
  const location = String(event?.location || "").trim();
  if (/^https?:\/\/\S+$/i.test(location)) list.push(location);
  const url = String(event?.url || "").trim();
  if (/^https?:\/\/\S+$/i.test(url) && !list.includes(url)) list.push(url);
  return list;
}

// The link members may open, or null while it is not validated.
export function shownRegistrationLink(event) {
  return SHOWN_LINK_STATUSES.includes(event?.linkStatus) && registrationCandidates(event).includes(event.linkCheckUrl)
    ? event.linkCheckUrl
    : null;
}

function plain(text) {
  return words(text).join(" ");
}

// Named accents (&ccedil;, &atilde;, ...) become the plain letter; the rest of
// the entities are decoded by decodeEntities.
function decodeAccents(text) {
  return text.replace(/&([a-z])(?:acute|grave|circ|tilde|cedil|uml|ring);/gi, "$1");
}

function stripTags(html) {
  return decodeEntities(decodeAccents(
    html
      .replace(/<(script|style|noscript|svg|template)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<[^>]+>/g, " "),
  )).replace(/\s+/g, " ").trim();
}

function metaContent(html, attr, name) {
  const re1 = new RegExp(`<meta[^>]*${attr}=["']${name}["'][^>]*content=["']([^"']*)["']`, "i");
  const re2 = new RegExp(`<meta[^>]*content=["']([^"']*)["'][^>]*${attr}=["']${name}["']`, "i");
  return (html.match(re1) || html.match(re2))?.[1] || "";
}

function ascii(text) {
  return String(text || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// The words that identify the race: the name before any separator, without
// filler words, years, distances and edition numbers, and without generic words
// when something else is left.
export function identifyingWords(title) {
  const all = [...new Set(words(baseName(title)).filter((w) => !STOP_WORDS.has(w)))];
  const specific = all.filter((w) => !GENERIC_WORDS.has(w));
  return specific.length ? specific : all;
}

// Pure check of a fetched page. `page` is { status, contentType, html, url }.
// Returns { status: "valid" | "invalid" | "unreachable", reason }.
export function assessRegistrationPage(page, event) {
  if (!page || page.status < 200 || page.status >= 300) {
    const code = page?.status;
    return {
      status: "unreachable",
      reason: code === 403 || code === 429
        ? `O site recusou a verificação automática (erro ${code}).`
        : code ? `A página respondeu com o erro ${code}.` : "Não foi possível abrir a página.",
    };
  }
  if (!/html/i.test(page.contentType || "")) return { status: "invalid", reason: "O link não abre uma página web." };

  const html = page.html || "";
  let path = "";
  try {
    path = decodeURIComponent(new URL(page.url).pathname).replace(/[-_/.+]/g, " ");
  } catch { /* keep empty */ }
  const title = decodeEntities(decodeAccents(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] || ""));
  const headings = [...html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)].map((m) => stripTags(m[1]));
  const head = [title, decodeEntities(decodeAccents(metaContent(html, "property", "og:title"))), ...headings, path].join(" | ");
  const body = stripTags(html);

  // About this event: every identifying word of the name is in the page title,
  // a heading or the address (also written together, as in "vulcantrail").
  const headWords = plain(head);
  const headCompact = headWords.replace(/ /g, "");
  const nameWords = identifyingWords(event.title);
  if (!nameWords.length) return { status: "invalid", reason: "O nome do evento não permite confirmar a página." };
  const missing = nameWords.filter((w) => !new RegExp(`\\b${w}\\b`).test(headWords) && !headCompact.includes(w));
  if (missing.length) {
    return { status: "invalid", reason: `A página não parece ser deste evento (não refere "${missing.join(" ")}").` };
  }

  // Same edition: when the title, headings or address name years, one of them
  // must be the event's year.
  const year = event.date ? new Date(event.date).getUTCFullYear() : null;
  const years = [...new Set((ascii(head.replace(COPYRIGHT_YEAR, " ")).match(/\b20\d\d\b/g) || []).map(Number))];
  if (year && years.length && !years.includes(year)) {
    return { status: "invalid", reason: `A página parece ser de outra edição (${years.join(", ")}).` };
  }

  // Registrations: the text, a link or a button of the page names them.
  const links = [...html.matchAll(/<(?:a|button)\b([^>]*)>([\s\S]*?)<\/(?:a|button)>/gi)]
    .map((m) => `${stripTags(m[2])} ${/href=["']([^"']+)["']/i.exec(m[1])?.[1] || ""}`)
    .join(" ");
  const text = ascii(`${body} ${links} ${path}`);
  if (!REGISTRATION.test(text)) return { status: "invalid", reason: "A página não fala de inscrições." };
  // One phase sold out while another is open is not closed.
  if (CLOSED.test(text) && !OPEN.test(text)) return { status: "valid", reason: "A página indica inscrições encerradas ou esgotadas." };
  return { status: "valid", reason: null };
}

function charsetOf(contentType, buffer) {
  const fromHeader = /charset=["']?([\w-]+)/i.exec(contentType || "")?.[1];
  const fromMeta = /<meta[^>]+charset=["']?([\w-]+)/i.exec(buffer.subarray(0, 4096).toString("latin1"))?.[1];
  const name = (fromHeader || fromMeta || "utf-8").toLowerCase();
  try {
    return new TextDecoder(name);
  } catch {
    return new TextDecoder("utf-8");
  }
}

function requestOnce(url, userAgent) {
  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const req = client.get(url, {
      headers: {
        "User-Agent": userAgent,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "pt-PT,pt;q=0.9,en;q=0.5",
        "Accept-Encoding": "identity",
      },
      timeout: TIMEOUT_MS,
      lookup: publicOnlyLookup,
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return resolve({ redirect: res.headers.location, status: res.statusCode });
      }
      const chunks = [];
      let size = 0;
      res.on("data", (chunk) => {
        size += chunk.length;
        if (size > MAX_HTML_BYTES) return req.destroy();
        chunks.push(chunk);
      });
      const done = () => {
        const buffer = Buffer.concat(chunks);
        const contentType = String(res.headers["content-type"] || "");
        resolve({ status: res.statusCode, contentType, html: charsetOf(contentType, buffer).decode(buffer) });
      };
      res.on("end", done);
      res.on("close", done);
      res.on("error", reject);
    });
    req.on("error", reject);
    req.on("timeout", () => req.destroy(new Error("Tempo esgotado")));
  });
}

async function requestWithFallback(url) {
  try {
    const response = await requestOnce(url, USER_AGENTS[0]);
    if (response.status !== 403 && response.status !== 429) return response;
    return await requestOnce(url, USER_AGENTS[1]).catch(() => response);
  } catch (err) {
    if (/não permitido/.test(err.message)) throw err;
    return requestOnce(url, USER_AGENTS[1]);
  }
}

// Fetches a page, following up to five redirects, each one checked again
// against addresses inside the server's network.
export async function fetchPage(address) {
  let url = new URL(address);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!["http:", "https:"].includes(url.protocol)) return null;
    const host = url.hostname.replace(/^\[|\]$/g, "");
    if (net.isIP(host) && isPrivateAddress(host)) return null;
    const response = await requestWithFallback(url);
    if (!response.redirect) return { ...response, url: url.href };
    url = new URL(response.redirect, url);
  }
  return null;
}

// Tries each candidate link and returns the first valid one, or the result of
// the first link when none is valid.
export async function checkEventLink(event) {
  const candidates = registrationCandidates(event);
  let first = null;
  for (const url of candidates) {
    let result;
    try {
      const page = await fetchPage(url);
      result = page ? assessRegistrationPage(page, event) : { status: "invalid", reason: "Endereço não permitido." };
    } catch (err) {
      result = { status: "unreachable", reason: `Não foi possível abrir a página (${String(err.message || err).slice(0, 80)}).` };
    }
    const entry = { url, ...result };
    if (result.status === "valid") return entry;
    first ||= entry;
  }
  return first;
}

function linkData(result) {
  return {
    linkCheckUrl: result?.url || null,
    linkStatus: result?.status || null,
    linkReason: result?.reason || null,
    linkCheckedAt: result ? new Date() : null,
  };
}

// Checks one stored event now and saves the result. Returns the saved fields.
export async function checkAndStoreEventLink(eventId) {
  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event) return null;
  const result = registrationCandidates(event).length ? await checkEventLink(event) : null;
  const data = linkData(result);
  await prisma.event.update({ where: { id: eventId }, data });
  return data;
}

// The staff confirm a link the automatic check could not validate (a page
// built by JavaScript, a site that refuses bots). The automatic check leaves
// it alone while the link stays the same.
export async function confirmEventLink(eventId, url) {
  const data = { linkCheckUrl: url, linkStatus: "confirmed", linkReason: "Confirmado pela direção.", linkCheckedAt: new Date() };
  await prisma.event.update({ where: { id: eventId }, data });
  return data;
}

// Whether an event's stored result no longer fits its links or is old.
export function needsLinkCheck(event, now = Date.now()) {
  const candidates = registrationCandidates(event);
  if (!candidates.length) return Boolean(event.linkStatus);
  if (!event.linkStatus || !candidates.includes(event.linkCheckUrl)) return true;
  if (event.linkStatus === "confirmed") return false;
  const age = now - new Date(event.linkCheckedAt || 0).getTime();
  return age > (event.linkStatus === "valid" ? RECHECK_VALID_MS : RECHECK_FAILED_MS);
}

// Starts a check in the background after a create or edit changed the links.
export function checkEventLinkLater(eventId) {
  checkAndStoreEventLink(eventId).catch((err) => console.error("[Link check]", eventId, err.message));
}

let running = false;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// After each sync: upcoming events whose links are new, changed or due again.
export async function checkPendingLinks({ limit = 15 } = {}) {
  const result = { checked: 0, valid: 0 };
  if (running) return { ...result, busy: true };
  running = true;
  try {
    const events = await prisma.event.findMany({
      where: {
        recurrenceStatus: "active",
        date: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        OR: [
          { url: { not: null } },
          { location: { startsWith: "http", mode: "insensitive" } },
          { linkStatus: { not: null } },
        ],
      },
      orderBy: { date: "asc" },
      take: 300,
    });
    for (const event of events) {
      if (result.checked >= limit) break;
      if (!needsLinkCheck(event)) continue;
      if (result.checked > 0) await sleep(PAUSE_MS);
      result.checked++;
      const data = await checkAndStoreEventLink(event.id);
      if (SHOWN_LINK_STATUSES.includes(data?.linkStatus)) result.valid++;
    }
  } finally {
    running = false;
  }
  return result;
}
