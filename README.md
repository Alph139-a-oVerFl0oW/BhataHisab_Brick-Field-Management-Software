# BhataHisab

Brick field management software: cash book, sales, deliveries, production, stock, ledgers and reports.
English and Bangla, light and dark, on phone and computer browsers.

| Folder | What it is | Runs on |
| --- | --- | --- |
| `frontend` | Website: Next.js, React, TypeScript | Vercel |
| `backend` | API: PHP 8.3, Laravel 13, MySQL | Hostnin (cPanel hosting) |
| `.github/workflows` | Checks and automatic deploy | GitHub Actions |

**To put it online, follow [DEPLOY.md](DEPLOY.md).**

## Who can do what

| | CEO | Manager | Accountant | Employee |
| --- | --- | --- | --- | --- |
| Production, deliveries, raw materials, headcount | yes | yes | yes | add only |
| Cash book, sales, purchases, ledgers, dues and SMS | yes | yes | yes | no |
| Reports, sales by area | yes | yes | yes | no |
| Profit and loss, owner money, season advances | yes | no | yes | no |
| Users, seasons, settings, Excel import, reopen a closed day | yes | no | no | no |

## How the numbers work

- **Former currency** is worked out from all earlier entries. Nobody types it.
- **Closing a day** locks that day and every earlier day. Only the CEO can reopen.
- **Seasons** go by date. Cash, balances and unsold bricks carry over by themselves.
- **Balance of a person** = work or bills + money received from them − money paid to them − bricks sold to them.
- **Profit and loss**: a sale counts on the challan date. A person's cost is the work or bills recorded for them; if none is recorded, the money paid counts. Unsold bricks are not counted as income.
- **Raw bricks** = made − ruined − loaded. **In the kiln** = loaded − unloaded. **Finished bricks** = unloaded − broken − delivered.
- **Raw material stock** = purchases and cash book lines with a quantity − what was used. The category and unit must match, such as Coal and ton.
- Brick rates, and majee, load and unload rates, are per 1,000 bricks.

## Where to change things

- Bangla words: `frontend/lib/bn.json` (website) and `backend/lang/bn.json` (messages)
- Reading of particulars, such as "Disel 30 Ltr": `frontend/lib/classify.ts`
- Rules for saving: `backend/app/Http/Controllers` and `backend/app/Support/Khata.php`
- Database tables: `backend/database/migrations`. After going live, add a new migration file; never edit the old one.

## Run it on your own computer

Needs Node.js 20.9+, PHP 8.3+, Composer and MySQL.

```
cd backend
composer install
cp .env.example .env        # fill in the database, SETUP_CODE and APP_URL
php artisan serve           # http://127.0.0.1:8000

cd ../frontend              # in a second terminal
npm install
cp .env.example .env.local  # BACKEND_URL=http://127.0.0.1:8000
npm run dev                 # http://localhost:3000
```

Backend test, on an empty database whose name ends in `_test`: `DB_DATABASE=bhatahisab_test php tests/smoke.php`
