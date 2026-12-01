# Bistro CM Pandurilor — platformă de comenzi online

Storefront, checkout, urmărire comandă, comandă de grup, fidelizare, panou de administrare și ecran de bucătărie.
Next.js 15 (App Router) · React 19 · TypeScript · Tailwind · Motion.

```bash
npm install
npm run dev          # http://localhost:3000  ·  administrare: /admin (PIN de dezvoltare 2027)  ·  bucătărie: /admin/bucatarie
npm run build && npm start
```

## Ce este implementat și funcțional

| Zonă | Detalii |
|---|---|
| Meniu real | 136 de produse în 20 de categorii, cu prețuri, descrieri, gramaje, opțiuni și ambalaje, extrase din pagina Glovo a restaurantului (`src/data/menu.json`, generat de `scripts/build-menu.mjs`). 77 de produse au fotografie reală; restul apar ca fișe tipografice. |
| Mood Ordering | 8 stări de poftă; fiecare e o regulă pe date reale (categorie, gramaj, preț, cuvinte din descriere) — `src/lib/moods.ts`. |
| Asistent | Motor pe reguli (`src/lib/engine.ts`): persoane, buget, ingrediente incluse/excluse, stare. Interfața `AssistantProvider` + `/api/assistant` sunt punctul de conectare pentru un model AI. |
| Interfață vie | Selecție după momentul zilei; „Pofta ta obișnuită”, „Comandă din nou”, „Favoritele tale”, „Descoperă ceva nou” pentru clienții care au acceptat personalizarea. |
| Coș plutitor | Capsulă care își schimbă forma: navigație, confirmare la adăugare, total, progres către comanda minimă / livrare gratuită (când sunt configurate). |
| Checkout | Fără cont; livrare sau ridicare; imediat sau programat; observații; cod promoțional; recompense; validare zonă; costuri defalcate. Prețurile se recalculează pe server. |
| Urmărire | `/comanda/[id]` se actualizează la 4 s. Timpul estimat apare doar după ce restaurantul îl comunică. |
| Comandă de grup | Link partajabil; fiecare își adaugă produsele; subtotal pe persoană; inițiatorul trimite comanda. |
| Fidelizare | Puncte la comenzile finalizate, niveluri, recompense — toate configurabile din administrare. |
| Administrare | Comenzi live cu semnal sonor, acceptare/respingere, timp de preparare, meniu (prețuri, disponibilitate, texte, alergeni), program, zone și taxe, promoții, oferte programate, pachete, clienți, statistici, export CSV, roluri (admin / manager / bucătărie), ecran de bucătărie. |
| Altele | PWA instalabilă, temă luminoasă/întunecată, consimțământ GDPR, Schema.org, `prefers-reduced-motion`, navigare din tastatură. |

Interacțiuni proprii: **Masa compusă** (persoane + buget → masă completă, un singur tap), **comanda într-o frază**, **glisează ca să adaugi** (rândurile din meniu, pe ecran tactil), **nota împărțită** în comanda de grup.

## Ce necesită configurare sau date de la restaurant

- **Date necunoscute, lăsate goale intenționat:** telefon, adresă, program, taxa de livrare și zonele, comanda minimă, alergenii, logo-ul oficial. Se completează din Administrare; până atunci interfața spune explicit „se confirmă”.
- **Prețurile și taxele de ambalaj** sunt cele afișate pe Glovo la data extragerii — de confirmat pentru comenzile directe. Reducerile Glovo nu au fost preluate.
- **Numele:** pagina Glovo indicată se numește „Bistro CM Tudor”; platforma folosește „Bistro CM Pandurilor”, conform brief-ului.
- **Fotografii:** 59 de produse nu au fotografie. Încărcarea de fișiere din administrare cere un spațiu de stocare (ex. Supabase Storage); momentan se poate seta un URL.
- **Stripe:** codul există (`/api/pay/stripe` + webhook), dar nu a fost testat cu chei reale. Fără `STRIPE_SECRET_KEY`, opțiunea „Card online” nu apare. **NETOPIA** nu este implementat.
- **Persistență:** date în fișier JSON (`DATA_DIR`), potrivit pentru un singur server cu disc persistent. Pentru serverless/scalare: `supabase/schema.sql` + înlocuirea funcțiilor din `src/lib/server/db.ts`. Actualizările „în timp real” sunt acum interogări la 4 s, nu abonări Realtime.
- **Analytics / pixeli:** se încarcă doar dacă ID-urile sunt în `.env` și după consimțământ; netestate cu ID-uri reale. Conversions API (server) nu este implementat — evenimentele poartă deja `transaction_id` pentru deduplicare.
- **Coșuri abandonate:** se salvează doar cu acord explicit și sunt listate în administrare; trimiterea mesajelor (SMS/e-mail) nu este implementată.
- **Imprimantă termică / POS:** `/api/admin/ticket/[id]` produce bonul în text de 32 de coloane; lipsește agentul local de tipărire.
- **Pagina de confidențialitate** descrie comportamentul real al platformei; textul juridic trebuie completat de restaurant.
- Statisticile grupează zilele după UTC; de aliniat la ora României înainte de lansare.

Variabile de mediu: vezi `.env.example`.
