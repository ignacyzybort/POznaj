import type { Metadata } from "next";
import LegalPage from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Polityka prywatności",
  description: "Jak POznaj przetwarza dane osobowe, jakie masz prawa i jak działają cookies.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalPage eyebrow="Dokumenty" title="Polityka prywatności." updated="2 grudnia 2026">
      <p>
        POznaj pomaga znaleźć wydarzenia w Poznaniu. Do działania potrzebujemy kilku danych —
        poniżej wyjaśniamy, jakie, po co i jak długo je trzymamy.
      </p>

      <h2>Administrator danych</h2>
      <p>
        Administratorem danych jest POznaj, kontakt:{" "}
        <a href="mailto:kontakt@po-znaj.pl">kontakt@po-znaj.pl</a>.
      </p>

      <h2>Jakie dane zbieramy</h2>
      <ul>
        <li><strong>Konto:</strong> adres e-mail, imię lub nazwa, zdjęcie profilowe i okładka.</li>
        <li><strong>Preferencje:</strong> dzielnica, ulubione kategorie, wiby, ustawienia przypomnień.</li>
        <li><strong>Aktywność:</strong> zapisane i wybrane wydarzenia, przypomnienia, znajomi, powiadomienia.</li>
        <li><strong>Dane techniczne:</strong> adres IP, typ urządzenia, logi błędów i podstawowe statystyki.</li>
        <li><strong>Lokalizacja:</strong> tylko jeśli wyrazisz zgodę — służy do pokazania wydarzeń w pobliżu.</li>
      </ul>

      <h2>Cele i podstawy prawne</h2>
      <ul>
        <li>Świadczenie usługi (konto, lista, plan, mapa) — art. 6 ust. 1 lit. b RODO.</li>
        <li>Bezpieczeństwo, zapobieganie nadużyciom i statystyki — art. 6 ust. 1 lit. f RODO.</li>
        <li>E-maile i powiadomienia marketingowe — tylko za zgodą, art. 6 ust. 1 lit. a RODO.</li>
      </ul>

      <h2>Odbiorcy danych</h2>
      <p>
        Korzystamy z dostawców infrastruktury: Vercel (hosting), Neon (baza danych),
        Resend (e-maile), Google i Apple (logowanie). Dane mogą trafić do organów
        publicznych wyłącznie na podstawie przepisów prawa.
      </p>

      <h2>Jak długo przechowujemy dane</h2>
      <p>
        Dane konta przechowujemy do jego usunięcia. Logi techniczne — do 90 dni.
        Dane o wydarzeniach są publiczne i mogą pozostać w archiwum po zakończeniu wydarzenia.
      </p>

      <h2>Twoje prawa</h2>
      <p>
        Masz prawo dostępu do danych, ich sprostowania, usunięcia, ograniczenia
        przetwarzania, przenoszenia oraz sprzeciwu. Możesz też wycofać zgodę w każdej
        chwili. Skargę możesz złożyć do Prezesa Urzędu Ochrony Danych Osobowych.
        W sprawie danych napisz na <a href="mailto:kontakt@po-znaj.pl">kontakt@po-znaj.pl</a>.
      </p>

      <h2>Cookies i pamięć przeglądarki</h2>
      <p>
        Używamy niezbędnych cookies do sesji i ochrony przed CSRF oraz pamięci
        przeglądarki do zapamiętania motywu. Analityka Vercel nie zapisuje cookies
        reklamowych. Nie sprzedajemy danych i nie profilujemy Cię reklamowo.
      </p>

      <h2>Bezpieczeństwo</h2>
      <p>
        Ruch jest szyfrowany (HTTPS), hasła nie są przechowywane — logowanie odbywa się
        przez Google, Apple lub jednorazowy link e-mail. Dostęp do danych mają wyłącznie
        osoby i usługi potrzebne do utrzymania aplikacji.
      </p>
    </LegalPage>
  );
}
