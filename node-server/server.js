const express = require('express');
const mysql = require('mysql2');
const bodyParser = require('body-parser');
const path = require('path');

const app = express();
const PORT = 3000;

require('dotenv').config();     

// Middleware
app.use(bodyParser.urlencoded({extended: true}));
app.use(bodyParser.json());
app.use(express.static('public'));

// MySQL connection
const db = mysql.createConnection({
    host: 'localhost', 
    user: 'root',
    password: process.env.DB_PASSWORD, 
    database: 'tournament_db'
})

db.connect((err) => {
    if(err) {
        console.error('Error connecting to database:', err);
        return;
    }
    console.log('Connected to MySQL database.');
})


const createTableQuery = `
CREATE TABLE IF NOT EXISTS registration (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    userId VARCHAR(100) NOT NULL,
    tournamentID VARCHAR(100) NOT NULL,
    create_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (tournamentID) REFERENCES tournament(tournamentID) ON DELETE CASCADE
)
`;

db.query(createTableQuery, (err) => {
    if(err){
        console.log('Error creating table:', err);
    } else {
        console.log('Registration table ensured.');
    }
});

// Serve the form page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Handle form submission
app.post('/register', (req, res) => {
    console.log('Received registration data:', req.body);
    const { userId, name, tournamentID} = req.body;

    if(!userId || !name || !tournamentID) {
        return res.status(400).send('All fields are required.');
    }
    
    const query = 'INSERT INTO registration (name, userId, tournamentID) VALUES (?, ?, ?)';
    db.query(query, [name, userId, tournamentID], (err, result) => {
        if(err) {
            console.error('Error inserting data:', err);
            return res.status(500).send({error: 'Database error'});
        }

        res.json({
            success: true, 
            message: 'User registered successfully!',
            id: result.insertId
        });
        
    });
});

app.get('/registrations/:tournamentId', (req, res) => {
    console.log('Fetching registrations for tournament:', req.params);
    const { tournamentId } = req.params;
    db.query('SELECT * FROM registration r JOIN tournament t ON r.tournamentID = t.tournamentID WHERE r.tournamentID = ? ORDER BY create_at DESC', [tournamentId], (err, results) => {
        if(err) {
            console.error('Error fetching data:', err);
            return res.status(500).json({error: 'Database error'})
        }
        res.json(results);
    })
})

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`)
})