# Dr Mama local pilot

Use Docker Desktop with Linux containers and Node 22.20 or newer. Start the API in one terminal from the project root.

```powershell
Set-Location services/api
npm.cmd ci
npm.cmd run setup
npm.cmd start
```

Setup creates the ignored root .env on first run, starts a dedicated PostgreSQL 17/PostGIS 3.5 database on 127.0.0.1:54329, and applies pending SQL migrations. Keep .env with the local volume. Setup is safe to repeat. The API uses a read-only directory role. The existing Windows database is separate.

In another terminal from the project root run

```powershell
Set-Location apps/patient
npm.cmd ci
npm.cmd run web
```

After initial installation skip both npm ci commands. Visit [the preview](http://localhost:8094) and [API health](http://127.0.0.1:4100/health). Both servers are local. Stop the foreground servers with Ctrl+C and run `docker compose stop db` at the root to pause PostgreSQL. The volume retains records.

## Directory API

- GET /api/catalog returns bilingual areas and specialties.
- GET /api/providers?area=0&kind=doctor&q=Jadhav searches Katraj. Use area=1 for Bibwewadi. Kind accepts all, doctor or hospital. Optional specialty takes a numeric ID. Search accepts up to 120 characters.
- GET /api/providers/10 returns one listing.
- GET /api/providers?ids=10,11 returns up to ten listings in recent-view order.

Migration 003 hides the original sample doctors and adds 17 clinic listings for 16 doctors from a May 2020 directory. The two standalone hospital cards remain fictional. Migration 004 assigns one random demo fee of ₹300–800 per listing. Real fees remain unknown. Verify contact numbers, hours and addresses before public use.

### Local contact import

The original PDF and phone numbers are excluded from Git. Place the original file at `docs/Listofdoctor.pdf`, install PyMuPDF with `python -m pip install pymupdf` and run `npm run contacts` in services/api after setup. The importer matches the pilot addresses, doctor names and source pages. Only the detail endpoint includes phone numbers. Call buttons open the dialer using India’s prefix for mobile numbers and Pune’s area code for eight-digit numbers. Seven-digit numbers are shown as printed with a warning. Without the PDF import, the directory works without calling.

### Address review

The clinic address determines the pilot area. Bibvewadi and Bibwewadi refer to the same area here. Pages 3 and 127 list Dhankawadi as the locality but explicitly place Sai Sneh Hospital in Katraj. Their PIN codes differ and were retained as printed. Page 128 lists Datt Memorial Hospital in Katraj with Bibvewadi as locality. Dr Sandip E Jadhav has one doctor record and two Katraj listings. His additional Shatayn Hospital entry on page 128 was excluded pending review because the address says Balagi Nagar. Page 145 places Sangam Hospital in Bibvewadi despite the broader Satara Road locality. Page 74 continues on page 75. The repeated address appendix was used for cross-checking only.

Run `npm.cmd test` in services/api with the seeded database running. Run `npm.cmd test` and `npm.cmd run test:ui` in apps/patient with both servers running and Chrome installed.
