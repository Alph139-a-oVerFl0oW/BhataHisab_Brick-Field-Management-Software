# Putting BhataHisab online

Do the parts in this order. You need: a GitHub account, a Vercel account, Hostnin hosting with cPanel, and a domain.
This guide uses `app.yourdomain.com` for the website and `api.yourdomain.com` for the backend.

Ask Hostnin first: **"Does my plan have PHP 8.3 or newer, MySQL, FTPS and subdomains?"** All four are needed. SSH is not.

## 1. Push the code to GitHub

First put the CI/CD file in place. Download `ci-cd.yml` from the chat, then in Terminal:

```
cd "/Users/wasikmahir/Desktop/work/project winter 2026/BhataHisab"
mkdir -p .github/workflows
mv ~/Downloads/ci-cd.yml .github/workflows/ci-cd.yml
```

On github.com press **New repository**, name it `bhatahisab`, choose **Private**, and add nothing else. Then in Terminal:

```
cd "/Users/wasikmahir/Desktop/work/project winter 2026/BhataHisab"
git init -b main
git add .
git commit -m "First version of BhataHisab"
git remote add origin https://github.com/YOUR-NAME/bhatahisab.git
git push -u origin main
```

If Git asks for a password, it wants a GitHub token, not your password. The easy way is the GitHub Desktop app: File > Add Local Repository > Publish.

Open the **Actions** tab on GitHub. "Frontend check" and "Backend check" should turn green. The deploy step is skipped for now.

## 2. Prepare the hosting (cPanel, once)

1. **MySQL Databases**: create a database and a user, and add the user to the database with **All Privileges**. Note all three values. cPanel puts your account name in front of both names.
2. **File Manager**: create a folder `bhatahisab-api` in your home folder, next to `public_html`, not inside it.
3. **Domains** (or Subdomains): create `api.yourdomain.com` with the document root `bhatahisab-api/public`.
   The `/public` part matters: without it, private files could be opened from the internet.
4. **MultiPHP Manager**: set PHP **8.3** or newer for `api.yourdomain.com`.
5. **SSL/TLS Status**: run AutoSSL so that `https://api.yourdomain.com` works.
6. **File Manager**, inside `bhatahisab-api`: create a file named `.env` (turn on "Show hidden files"). Copy the text of `backend/.env.example` into it and fill in:
   - `APP_URL`, and `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` from step 1
   - `SETUP_CODE`: your own secret of 12 letters or more
   - `DEPLOY_KEY`: a random secret of 24 letters or more. Make one with `openssl rand -hex 24`
   - `APP_KEY`: run `echo "base64:$(openssl rand -base64 32)"` and paste the result
   Put values with spaces or `#` inside "double quotes".
7. **FTP Accounts**: create an account for GitHub whose directory is exactly `bhatahisab-api`. Note the username, password and server name.

## 3. Turn on automatic backend deploy (GitHub)

In the repository: **Settings > Secrets and variables > Actions**.

| Tab | Name | Value |
| --- | --- | --- |
| Secrets | `FTP_SERVER` | the FTP server name, such as `ftp.yourdomain.com` |
| Secrets | `FTP_USERNAME` | the FTP username |
| Secrets | `FTP_PASSWORD` | the FTP password |
| Secrets | `DEPLOY_KEY` | the same DEPLOY_KEY as in the `.env` file |
| Variables | `BACKEND_URL` | `https://api.yourdomain.com` |
| Variables | `DEPLOY_BACKEND` | `on` |

Then **Actions > Check and deploy > Run workflow**. The first upload has thousands of small files and can take a long time; later ones send only changes.
When it is green, open `https://api.yourdomain.com/api/status`. It should show `{"ready":false}`.

## 4. Deploy the website (Vercel)

1. **Add New > Project**, and import the `bhatahisab` repository.
2. Set **Root Directory** to `frontend`.
3. Under **Environment Variables** add `BACKEND_URL` = `https://api.yourdomain.com`, for Production only.
4. Press **Deploy**.
5. In **Settings > Domains** add `app.yourdomain.com`, and create the DNS record that Vercel shows.

Vercel's free Hobby plan is for personal use only. A business needs the Pro plan.

## 5. First use

1. Open the website. Type your `SETUP_CODE` and create the CEO account.
2. **Import Excel**: choose the khata workbook, read the findings, and import.
3. **Settings**: add the manager, the accountant and the three employees. Check the season dates.
4. **Raw materials**: count today's stock and choose "Stock counted".
5. **People & ledgers**: add the work each majee has done so far, so that the balances and the profit become true.

## Everyday changes (version control)

```
git switch -c new-idea        # work in a branch, never directly in main
git add . && git commit -m "What changed"
git push -u origin new-idea
```

Open a **Pull request** on GitHub. When the checks are green, press **Merge**. Vercel then deploys the website, and GitHub deploys the backend and updates the database.
To block merging while a check is red: Settings > Rules > New branch ruleset for `main` > Require status checks.
To go back: press **Revert** on the pull request. Database changes are not reversed by this.

## SMS reminders (optional)

Open an account at sms.net.bd, buy a balance, and put the API key in `SMS_API_KEY` in the backend `.env`. Without it, "Text from this phone" on the Dues page still works.

## Backup

Turn on cPanel's automatic backup, or use **Backup > Download a MySQL Database Backup** every week. Keep a copy outside the hosting. Reports > Download Excel is a readable copy, but it cannot restore the app.

## If something is wrong

| What you see | What to check |
| --- | --- |
| "The backend is not ready" on the website | Open `/api/status` on the backend address. If it fails, check the subdomain folder, PHP version and `.env` |
| `/api/status` shows "Server Error" | Database name, user or password in `.env`. Details are in `bhatahisab-api/storage/logs/laravel.log` |
| You are signed out at once, or always "Sign in again" | The hosting may be removing the Authorization header. Check that `public/.htaccess` was uploaded |
| FTP step fails | FTP account directory, or ask Hostnin whether FTPS and logins from abroad are allowed |
| "Update the database" fails with 403 | `DEPLOY_KEY` differs between GitHub and `.env` |
