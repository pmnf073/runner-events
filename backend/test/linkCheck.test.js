import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assessRegistrationPage,
  identifyingWords,
  needsLinkCheck,
  registrationCandidates,
  shownRegistrationLink,
} from "../src/services/linkCheck.js";

const event = { title: "Vulcan Trail 2027", date: "2027-01-03T00:00:00.000Z" };
const url = "https://www.trilhoperdido.com/evento/vulcan-trail-2027";
const page = (html, extra = {}) => ({ status: 200, contentType: "text/html; charset=utf-8", url, html, ...extra });

const registrationPage = `<html><head><title>Vulcan Trail 2027 | Trilho Perdido</title></head>
<body><h1>Vulcan Trail</h1><p>Trail Longo 20 km, Trail Curto 12 km.</p>
<a href="/inscricao/123">Inscrever</a></body></html>`;

test("identifyingWords drops generic words, years and distances", () => {
  assert.deepEqual(identifyingWords("Vulcan Trail 2027"), ["vulcan"]);
  assert.deepEqual(identifyingWords("6ª Corrida CIMPOR (10 km)"), ["cimpor"]);
  assert.deepEqual(identifyingWords("Meia Maratona"), ["meia", "maratona"]);
});

test("a registration page of the event is valid", () => {
  assert.deepEqual(assessRegistrationPage(page(registrationPage), event), { status: "valid", reason: null });
});

test("accents and words written together still match", () => {
  const html = `<title>Inscrições abertas</title><h1>VULCANTRAIL</h1><p>Faz já a tua inscrição.</p>`;
  assert.equal(assessRegistrationPage(page(html, { url: "https://example.pt/" }), event).status, "valid");
});

test("a page about another event is rejected", () => {
  const html = `<title>Sintra Trail 2027</title><h1>Sintra Trail</h1><a href="/inscricoes">Inscrições</a>`;
  const result = assessRegistrationPage(page(html, { url: "https://example.pt/sintra-trail" }), event);
  assert.equal(result.status, "invalid");
  assert.match(result.reason, /não parece ser deste evento/);
});

test("a page of another edition is rejected", () => {
  const html = `<title>Vulcan Trail 2025</title><a href="/inscricoes">Inscrições</a>`;
  const result = assessRegistrationPage(page(html, { url: "https://example.pt/vulcan-trail-2025" }), event);
  assert.equal(result.status, "invalid");
  assert.match(result.reason, /outra edição \(2025\)/);
});

test("a page without registrations is rejected", () => {
  const html = `<title>Vulcan Trail 2027</title><p>Fotografias da prova.</p>`;
  const result = assessRegistrationPage(page(html), event);
  assert.equal(result.status, "invalid");
  assert.match(result.reason, /não fala de inscrições/);
});

test("closed registrations stay valid with a note", () => {
  const html = `<title>Vulcan Trail 2027</title><p>Inscrições encerradas.</p>`;
  const result = assessRegistrationPage(page(html), event);
  assert.equal(result.status, "valid");
  assert.match(result.reason, /encerradas/);
});

test("errors, refusals and non-HTML answers", () => {
  assert.equal(assessRegistrationPage(page("", { status: 404 }), event).status, "unreachable");
  assert.match(assessRegistrationPage(page("", { status: 403 }), event).reason, /recusou/);
  assert.equal(assessRegistrationPage(page("%PDF", { contentType: "application/pdf" }), event).status, "invalid");
  assert.equal(assessRegistrationPage(null, event).status, "unreachable");
});

test("script text does not count as registrations", () => {
  const html = `<title>Vulcan Trail 2027</title><script>var inscricoes = 1;</script><p>Resultados</p>`;
  assert.equal(assessRegistrationPage(page(html), event).status, "invalid");
});

test("candidates: a web address in the location first, then the URL field", () => {
  assert.deepEqual(registrationCandidates({ location: ` ${url} `, url: "https://www.portugalrunning.com/eventos/vulcan-trail/" }),
    [url, "https://www.portugalrunning.com/eventos/vulcan-trail/"]);
  assert.deepEqual(registrationCandidates({ location: "Jardim do Choupal", url: null }), []);
  assert.deepEqual(registrationCandidates({ location: url, url }), [url]);
});

test("members only see a validated link that is still the event's", () => {
  assert.equal(shownRegistrationLink({ location: url, linkStatus: "valid", linkCheckUrl: url }), url);
  assert.equal(shownRegistrationLink({ location: url, linkStatus: "confirmed", linkCheckUrl: url }), url);
  assert.equal(shownRegistrationLink({ location: url, linkStatus: "invalid", linkCheckUrl: url }), null);
  assert.equal(shownRegistrationLink({ location: "https://other.pt/x", linkStatus: "valid", linkCheckUrl: url }), null);
});

test("needsLinkCheck", () => {
  const now = Date.parse("2027-01-10T00:00:00Z");
  const base = { location: url, linkCheckUrl: url };
  assert.equal(needsLinkCheck({ location: url }, now), true);
  assert.equal(needsLinkCheck({ ...base, linkStatus: "valid", linkCheckedAt: "2027-01-08T00:00:00Z" }, now), false);
  assert.equal(needsLinkCheck({ ...base, linkStatus: "valid", linkCheckedAt: "2027-01-01T00:00:00Z" }, now), true);
  assert.equal(needsLinkCheck({ ...base, linkStatus: "invalid", linkCheckedAt: "2027-01-08T00:00:00Z" }, now), true);
  assert.equal(needsLinkCheck({ ...base, linkStatus: "confirmed", linkCheckedAt: "2026-01-01T00:00:00Z" }, now), false);
  assert.equal(needsLinkCheck({ ...base, location: "https://new.pt/", linkStatus: "confirmed" }, now), true);
  assert.equal(needsLinkCheck({ location: "Choupal", linkStatus: "valid" }, now), true);
  assert.equal(needsLinkCheck({ location: "Choupal" }, now), false);
});

test("fetchPage refuses addresses inside the server's network", async () => {
  const { fetchPage } = await import("../src/services/linkCheck.js");
  assert.equal(await fetchPage("http://127.0.0.1/"), null);
  assert.equal(await fetchPage("ftp://example.pt/"), null);
  await assert.rejects(fetchPage("http://localhost:9/"), /não permitido/);
});

test("named accent entities are read as letters", () => {
  const html = `<title>Vulcan Trail 2027</title><p>Modo de inscri&ccedil;&atilde;o</p>`;
  assert.equal(assessRegistrationPage(page(html), event).status, "valid");
});

test("a copyright year in the footer is not another edition", () => {
  const html = `<title>Inscrições – Fimdaeuropa</title><h2>Inscreve-te e corre connosco!</h2><h6>© 2026 Corrida Fim da Europa</h6>`;
  const result = assessRegistrationPage(page(html, { url: "https://fimdaeuropa.com/inscricoes/" }), { title: "Fim da Europa 2027", date: "2027-01-31T00:00:00Z" });
  assert.deepEqual(result, { status: "valid", reason: null });
});

test("one phase sold out while another is open is not closed", () => {
  const html = `<title>Vulcan Trail 2027</title><p>1ª Fase · ESGOTADA</p><p>2ª Fase · ABERTA</p><a>Inscreva-se já</a>`;
  assert.deepEqual(assessRegistrationPage(page(html), event), { status: "valid", reason: null });
});
