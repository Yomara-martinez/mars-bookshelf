# Mar's Bookshelf — PHP edition
Requires PHP 8.1+, PDO PostgreSQL, cURL, PostgreSQL, and a SendGrid account with a verified sender. No Node.js required to run.

On Mac with Homebrew: `brew install php postgresql@16`, then `brew services start postgresql@16`. Add PostgreSQL to PATH: `export PATH="$(brew --prefix postgresql@16)/bin:$PATH"`.

1. `createdb mars_bookshelf`
2. `cp config.example.php config.php` and edit the database username (usually output of `whoami`), admin password, SendGrid API key with Mail Send permission, verified sender and recipient email. Never commit config.php.
3. `php setup.php`
4. `php -S 127.0.0.1:3000 -t public router.php`
5. Open http://localhost:3000. Register a test customer, save a book, log out and back in, place a simulated order, check inventory and recipient inbox. Admin is a separate password login.

Prices and stock are demo data; covers are placeholders until verified image URLs are supplied through the admin form. Email success means SendGrid accepted the request, not guaranteed inbox delivery. Local classroom demo only. PHP syntax checked; PostgreSQL and email integration require live testing.
