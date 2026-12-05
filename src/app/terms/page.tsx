import type { Metadata } from "next";
import LegalPage from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Regulamin",
  description: "Zasady korzystania z POznaj — konta, treści, odpowiedzialność i zgłoszenia.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalPage eyebrow="Dokumenty" title="Regulamin." updated="2 grudnia 2026">
      <p>
        Korzystając z POznaj, akceptujesz poniższe zasady. Napisaliśmy je po ludzku —
        chodzi o to, żeby wspólnie dbać o jakość katalogu i komfort innych osób.
      </p>

      <h2>Co robi POznaj</h2>
      <p>
        POznaj to katalog wydarzeń w Poznaniu: łączy informacje od organizatorów,
        pozwala zapisywać wydarzenia, układać plan i dzielić się nim ze znajomymi.
        Nie jesteśmy organizatorem wydarzeń i nie sprzedajemy biletów.
      </p>

      <h2>Konto</h2>
      <ul>
        <li>Konto zakładasz przez Google, Apple lub jednorazowy link e-mail.</li>
        <li>Podawaj prawdziwe dane i nie udostępniaj konta innym osobom.</li>
        <li>Możesz usunąć konto, pisząc na <a href="mailto:kontakt@po-znaj.pl">kontakt@po-znaj.pl</a>.</li>
      </ul>

      <h2>Treści i wydarzenia</h2>
      <p>
        Informacje o wydarzeniach pochodzą od organizatorów i źródeł publicznych.
        Staramy się je sprawdzać, ale godziny, ceny i dostępność mogą się zmienić —
        przed wyjściem potwierdź szczegóły u organizatora. Linki zewnętrzne prowadzą
        do stron, za które nie odpowiadamy.
      </p>

      <h2>Zasady korzystania</h2>
      <ul>
        <li>Nie publikuj treści bezprawnych, obraźliwych ani cudzych bez zgody.</li>
        <li>Nie próbuj przeciążać, hakować ani obchodzić zabezpieczeń serwisu.</li>
        <li>Nie wysyłaj spamu i nie zapraszaj osób, które nie chcą otrzymywać zaproszeń.</li>
      </ul>

      <h2>Odpowiedzialność</h2>
      <p>
        Serwis udostępniamy „tak jak jest”. Nie gwarantujemy nieprzerwanego działania
        ani kompletności katalogu. W granicach prawa nie odpowiadamy za szkody
        wynikające z udziału w wydarzeniach organizowanych przez osoby trzecie.
      </p>

      <h2>Zmiany</h2>
      <p>
        Regulamin możemy aktualizować, gdy zmienia się usługa lub przepisy.
        O istotnych zmianach poinformujemy w aplikacji lub e-mailem.
      </p>

      <h2>Kontakt</h2>
      <p>
        Pytania, zgłoszenia i reklamacje:{" "}
        <a href="mailto:kontakt@po-znaj.pl">kontakt@po-znaj.pl</a>.
      </p>
    </LegalPage>
  );
}
