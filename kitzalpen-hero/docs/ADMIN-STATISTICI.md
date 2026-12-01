# KitzAlpen – panou de administrare cu statistici live

Adresa: **https://www.kitzalpen.at/admin/**. Rulează pe hostingul cyber_Folks, cu PHP + SQLite. Nu are nevoie de alt serviciu.

## Prima pornire
1. Urcă arhiva site-ului ca de obicei. Folderele `admin/` și `stats/` sunt incluse.
2. Deschide `/admin/` și creează contul: cheia de configurare (din `admin/config.php`, primită separat), utilizator și parolă de minimum 10 caractere.
3. După creare, cheia nu mai poate face nimic: contul există deja.

## Utilizatori (maximum 3, conectați în același timp)
- Primul cont creat este **administrator**. Din fila „Cont” poate adăuga încă 2 utilizatori, le poate schimba parola sau îi poate șterge.
- Fiecare utilizator își schimbă singur parola din fila „Cont”.
- Toți pot fi conectați deodată, fiecare din browserul sau telefonul lui.
- Un utilizator șters este deconectat imediat.

## Ce arată
- **Live** (se actualizează la 5 secunde):
  - câți vizitatori sunt acum pe site (activi în ultimele 3 minute);
  - pe ce pagină e fiecare, din ce țară, de pe ce dispozitiv și din ce sursă au venit;
  - de cât timp sunt pe site și câte pagini au văzut;
  - fluxul de acțiuni: pagini deschise, clicuri pe rezervare, WhatsApp, telefon, e-mail, tur 360°, preparate din meniu.
- **Rapoarte** (azi, ieri, 7, 30, 90 de zile):
  - vizitatori, vizite, pagini vizualizate, durata medie, câți pleacă după o singură pagină;
  - vizite cu contact sau rezervare și rata de conversie;
  - grafic pe ore sau pe zile;
  - pagini populare, timp și derulare pe pagină, pagini de intrare și de ieșire;
  - surse (Google, Facebook, WhatsApp, ChatGPT, Booking …), tip de trafic, campanii UTM;
  - țări, limbi, dispozitive, browsere;
  - acțiuni și detalii: ce preparate se deschid, ce caută oaspeții în meniu, schimbări de limbă.

## Confidențialitate (GDPR)
- Fără cookie-uri pentru vizitatori și fără adrese IP salvate. Vizitatorul este un cod care se schimbă zilnic (hash cu „sare” nouă în fiecare zi), deci nu poate fi legat de o persoană sau de alte zile.
- Țara se estimează din fusul orar al browserului, nu din IP.
- Datele stau pe hosting, în `kitzalpen-stats-data/`, în afara folderului public. Evenimentele se șterg automat după 400 de zile.
- **De adăugat în Datenschutzerklärung (declarația de confidențialitate) a site-ului:** o frază despre statistica proprie, anonimă și fără cookie-uri. Modelul e mai jos.

> Wir erstellen anonyme Zugriffsstatistiken auf unserem eigenen Server, ohne Cookies und ohne Speicherung von IP-Adressen. Ein Besuch wird über einen täglich wechselnden, nicht rückführbaren Code gezählt; erfasst werden aufgerufene Seiten, Herkunftsseite, Gerätetyp, Browsersprache und Zeitzone. Rechtsgrundlage: berechtigtes Interesse (Art. 6 Abs. 1 lit. f DSGVO). Die Daten werden nach spätestens 400 Tagen gelöscht.

## Tehnic
- `stats/c.php` primește semnalele de la site; `stats/lib.php` conține logica comună.
- `admin/index.php` e pagina de login și panoul; `admin/api.php` trimite datele către panou.
- Semnalele se trimit doar de pe domeniul kitzalpen.at. Roboții sunt ignorați, iar un vizitator poate trimite cel mult 240 de semnale la 10 minute.
- Login: maximum 8 încercări greșite la 15 minute.
