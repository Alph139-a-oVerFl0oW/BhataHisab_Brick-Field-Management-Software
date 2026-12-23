# Putting BhataHishab online

Code goes to GitHub. GitHub checks it, sends the backend to Hostnin, and Vercel builds the website. Nothing is uploaded by hand.

## 1. Hostnin (once)

1. Website settings: **PHP version** 8.3 or newer, **SSL** on.
2. **Databases**: create a new database and user with all privileges. Do not use the database of another website.
3. **Terminal**: run `hosting/connect.sh` with the website address, the SSH login and the SSH port, as shown on the hosting page:
   ```
   bash <(curl -fsSL https://raw.githubusercontent.com/Alph139-a-oVerFl0oW/BhataHisab_Brick-Field-Management-Software/main/hosting/connect.sh) <website address> <user@server> <port>
   ```
   It saves the database details in a private `.env` file, and prints the setup code, the GitHub secret and the document root.
4. **Document root**: the folder it printed, ending in `/public`. Without `/public`, private files could be opened from the internet.

## 2. GitHub (once)

**Settings > Secrets and variables > Actions > New repository secret**: name `HOSTING`, value the long line from step 1.
Then **Actions > Check and deploy > Run workflow**. When it is green, `https://<website address>/api/status` shows `{"ready":false}`.
The key in this secret can only hand over a new backend. To cancel it, delete the line ending in `bhatahishab-github` from `~/.ssh/authorized_keys` on the hosting.

## 3. Vercel (once)

1. **Add New > Project**, and import this repository.
2. **Root Directory**: `frontend`.
3. **Environment Variables**: `BACKEND_URL` = `https://<website address>`.
4. **Deploy**.

Vercel's free Hobby plan is for personal use only. A business needs the Pro plan.

## 4. First use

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

Turn on the hosting's automatic backup, or use **Backup > Download a MySQL Database Backup** every week. Keep a copy outside the hosting. Reports > Download Excel is a readable copy, but it cannot restore the app.

## If something is wrong

| What you see | What to check |
| --- | --- |
| "The backend is not ready" on the website | Open `/api/status` on the backend address. If it fails, check the subdomain folder, PHP version and `.env` |
| `/api/status` shows "Server Error" | Database name, user or password in `.env`. Details are in `backend/storage/logs/laravel.log` |
| You are signed out at once, or always "Sign in again" | The hosting may be removing the Authorization header. Check that `public/.htaccess` was uploaded |
| "Send the backend" is red | Open it and read the last lines. They say what to check |
