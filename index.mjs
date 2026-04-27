import session from "express-session";
import express from 'express';
import mysql from 'mysql2/promise';
import bcrypt, { hash } from 'bcrypt';
const app = express();
app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(session({
    secret: 'quotes-secret-key',
    resave: false,
    saveUninitialized: false
}));

//for Express to get values using the POST method
app.use(express.urlencoded({ extended: true }));

//setting up database connection pool, replace values in red
const pool = mysql.createPool({
    host: "kil9uzd3tgem3naa.cbetxkdyhwsb.us-east-1.rds.amazonaws.com",
    user: "n1xubf4cx3ibld5u",
    password: "axsjd9n586hdolvp",
    database: "rx0poggp89fjetjb",
    connectionLimit: 10,
    waitForConnections: true
});
//routes
app.get('/', (req, res) => {
    res.render('login.ejs')
});

//login route to display the login form
app.get('/login', (req, res) => {
    res.render('login.ejs')
});

app.post('/login', async (req, res) => {
    let { username, password } = req.body;

    let sql = `SELECT * 
               FROM admin
               WHERE username = ?`;
    const [rows] = await pool.query(sql, [username]);

    if (rows.length > 0) {
        let hashedPassword = rows[0].password;
        const match = await bcrypt.compare(password, hashedPassword);

        if (match) {
            req.session.authenticated = true;
            req.session.fullName = rows[0].firstName + " " + rows[0].lastName;
            res.redirect('/admin');
            return;
        }
    }

    let loginError = "Invalid username or password!";
    res.render('login.ejs', { loginError });
});

//logout route
app.get('/logout', (req, res) => {
    req.session.destroy(() => {
        res.redirect('/login');
    }); 
});

app.get('/admin', requireLogin, (req, res) => {
    res.render('home.ejs')
});

//Get all quotes from database and display
app.get('/quotes', requireLogin, async (req, res) => {
    let sql = `SELECT quote, quoteId
            FROM quotes
            ORDER BY quote`;
    const [quotes] = await pool.query(sql);
    res.render('quotes.ejs', { quotes });
});
//getting all info on quote based on the quote id
app.get('/updateQuote', requireLogin, async (req, res) => {
    let quoteId = req.query.quoteId;

    let sql = `SELECT *
               FROM quotes
               WHERE quoteId = ?`;
    const [quoteRows] = await pool.query(sql, [quoteId]);

    let sql2 = `SELECT authorId, firstName, lastName
                FROM authors
                ORDER BY lastName`;
    const [authors] = await pool.query(sql2);

    let sql3 = `SELECT DISTINCT category
                FROM quotes
                ORDER BY category`;
    const [categories] = await pool.query(sql3);

    res.render('updateQuote.ejs', {
        quoteInfo: quoteRows[0],
        authors,
        categories
    });
});

app.post('/updateQuote', requireLogin, async (req, res) => {
    let quote = req.body.quote;
    let category = req.body.category;
    let authorId = req.body.authorId;
    let quoteId = req.body.quoteId;

    let sql = `UPDATE quotes
                SET quote = ?,
                    category = ?,
                    authorId = ?
                WHERE quoteId = ?`;
    let sqlParams = [quote, category, authorId, quoteId];
    const [rows] = await pool.query(sql, sqlParams);
    res.redirect('/quotes');
});

//route to display the form to add a new author
app.get('/addAuthor', requireLogin, (req, res) => {
    res.render('addAuthor.ejs')
});

//route to save the author info into the database
app.post('/addAuthor', requireLogin, async (req, res) => {
    let firstName = req.body.firstName;
    let lastName = req.body.lastName;
    let dob = req.body.dob;
    let dod = req.body.dod;
    let bio = req.body.bio;
    let sex = req.body.sex;
    let portrait = req.body.image;

    let sql = `INSERT INTO authors
               (firstName, lastName, dob, dod, biography, sex, portrait)
               VALUES
               (?, ?, ?, ?, ?, ?, ?)`;
    let sqlParams = [firstName, lastName, dob, dod, bio, sex, portrait];

    const [rows] = await pool.query(sql, sqlParams);

    res.redirect('/authors');

});

//route to display the form to add a new quote
app.get('/addQuote', requireLogin, async (req, res) => {

    let sql = `SELECT authorId, firstName, lastName
    FROM authors
    ORDER BY lastName`;

    let sqlCat = `SELECT DISTINCT category
    FROM quotes
    ORDER BY category`;

    const [authors] = await pool.query(sql);
    const [categories] = await pool.query(sqlCat);


    res.render("addQuote.ejs", { authors, categories })
});

app.post('/addQuote', requireLogin, async (req, res) => {

    let quote = req.body.quote;
    let category = req.body.category;
    let authorId = req.body.authorId;

    let sql = `INSERT INTO quotes
        (quote, category, authorId)
        VALUES (?, ?, ?)`;

    let sqlParams = [quote, category, authorId];

    const [rows] = await pool.query(sql, sqlParams);
    res.redirect('/quotes');
});

app.get('/authors', requireLogin, async (req, res) => {
    let sql = `SELECT firstName, lastName, authorId
                FROM authors
                ORDER BY lastName`
    const [authors] = await pool.query(sql);
    res.render('authors.ejs', { authors })
});

//Displays the form to update existing author
app.get('/updateAuthor', requireLogin, async (req, res) => {
    let authorId = req.query.authorId;
    let sql = `SELECT *, DATE_FORMAT(dob, '%Y-%m-%d') ISOdob, DATE_FORMAT(dod, '%Y-%m-%d') ISOdod
                FROM authors
                WHERE authorId = ?`
    const [authorInfo] = await pool.query(sql, [authorId])
    res.render('updateAuthor.ejs', { authorInfo })
});

app.post('/updateAuthor', requireLogin, async (req, res) => {
    let firstName = req.body.firstName;
    let lastName = req.body.lastName;
    let dob = req.body.dob;
    let dod = req.body.dod;
    let bio = req.body.bio;
    let sex = req.body.sex;
    let portrait = req.body.image;
    let authorId = req.body.authorId;
    let sql = `UPDATE authors
                SET
                firstName = ?, 
                lastName = ?,
                dob = ?,
                dod = ?,
                biography = ?,
                sex = ?,
                portrait = ?
                WHERE authorId = ?
                `;

    let sqlParams = [firstName, lastName, dob, dod, bio, sex, portrait, authorId];
    const [rows] = await pool.query(sql, sqlParams);
    res.redirect('/authors');
});

app.get('/deleteAuthor', requireLogin, async (req, res) => {
    let authorId = req.query.authorId;
    let sql = `SELECT * FROM authors
                WHERE authorId = ?`

    const [authorInfo] = await pool.query(sql, [authorId])
    res.render('deleteAuthor.ejs', { authorInfo })
});

app.post('/deleteAuthor', requireLogin, async (req, res) => {
    let authorId = req.body.authorId;

    await pool.query(`DELETE FROM quotes WHERE authorId = ?`, [authorId]);
    await pool.query(`DELETE FROM authors WHERE authorId = ?`, [authorId]);

    res.redirect('/authors');
});

app.get('/deleteQuote', requireLogin, async (req, res) => {
    let quoteId = req.query.quoteId;

    let sql = `SELECT * FROM quotes WHERE quoteId = ?`;
    const [quoteInfo] = await pool.query(sql, [quoteId]);

    res.render('deleteQuote.ejs', { quoteInfo });
});

app.post('/deleteQuote', requireLogin, async (req, res) => {
    let quoteId = req.body.quoteId;

    let sql = `DELETE FROM quotes WHERE quoteId = ?`;
    await pool.query(sql, [quoteId]);

    res.redirect('/quotes');
});


app.get("/dbTest", async (req, res) => {
    try {
        const [rows] = await pool.query("SELECT CURDATE()");
        res.send(rows);
    } catch (err) {
        console.error("Database error:", err);
        res.status(500).send("Database error!");
    }
});//dbTest
app.listen(3000, () => {
    console.log("Express server running")
})

//middlewares
function requireLogin(req, res, next) {
    if (!req.session.authenticated) {
        return res.redirect('/login');
    }
    next();
}