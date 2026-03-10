const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt-nodejs');
const knex = require('knex');
const fetch = require('node-fetch');

// Database connection configuration
const db = knex({
  client: 'mssql',
  connection: {
    server: 'localhost',
    user: 'smartbrain_user',
    password: 'smartbrain123',
    database: 'smartbrain',
    options: {
      encrypt: true,
      trustServerCertificate: true,
      enableArithAbort: true,
    },
  },
});

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Test route
app.get('/', (req, res) => {
  res.send('Backend server is running!');
});

// Signin endpoint
app.post('/signin', (req, res) => {
  db.select('email', 'hash')
    .from('login')
    .where('email', '=', req.body.email)
    .then((data) => {
      const isValid = bcrypt.compareSync(req.body.password, data[0].hash);
      if (isValid) {
        return db
          .select('*')
          .from('users')
          .where('email', '=', req.body.email)
          .then((user) => {
            res.json(user[0]);
          })
          .catch((err) => res.status(400).json('unable to get user'));
      } else {
        res.status(400).json('wrong credentials');
      }
    })
    .catch((err) => res.status(400).json('wrong credentials'));
});

// Register endpoint
app.post('/register', (req, res) => {
  const { email, name, password } = req.body;

  const hash = bcrypt.hashSync(password);

  db.transaction((trx) => {
    // INSERT INTO USERS FIRST
    trx('users')
      .insert({
        email: email,
        name: name,
        joined: new Date(),
      })
      .then(() => {
        // THEN INSERT INTO LOGIN
        return trx
          .insert({
            hash: hash,
            email: email,
          })
          .into('login');
      })
      .then(() => {
        return trx
          .select('*')
          .from('users')
          .where('email', '=', email)
          .then((user) => {
            res.json(user[0]);
          });
      })
      .then(trx.commit)
      .catch(trx.rollback);
  }).catch((err) => {
    console.log('Registration error:', err);
    res.status(400).json('unable to register');
  });
});

// Get profile endpoint
app.get('/profile/:id', (req, res) => {
  const { id } = req.params;
  db.select('*')
    .from('users')
    .where({ id })
    .then((user) => {
      if (user.length) {
        res.json(user[0]);
      } else {
        res.status(400).json('Not found');
      }
    })
    .catch((err) => res.status(400).json('error getting user'));
});

// Update image count endpoint
app.put('/image', (req, res) => {
  const { id } = req.body;
  db('users')
    .where('id', '=', id)
    .increment('entries', 1)
    .then((rows) => {
      return db
        .select('entries')
        .from('users')
        .where('id', '=', id)
        .then((entries) => {
          res.json(entries[0].entries);
        });
    })
    .catch((err) => res.status(400).json('unable to get entries'));
});

// // Clarifai face detection endpoint
// app.post('/imageurl', (req, res) => {
//   fetch('https://api.clarifai.com/v2/models/face-detection/outputs', {
//     method: 'POST',
//     headers: {
//       Accept: 'application/json',
//       Authorization: 'Key a1f356a134634282a2215c848bb13ef1',
//       'Content-Type': 'application/json',
//     },
//     body: JSON.stringify({
//       user_app_id: {
//         user_id: 'clarifai',
//         app_id: 'main',
//       },
//       inputs: [
//         {
//           data: {
//             image: {
//               url: req.body.input,
//             },
//           },
//         },
//       ],
//     }),
//   })
//     .then((response) => response.json())
//     .then((data) => {
//       console.log('Clarifai API response:', data); // Debug log
//       res.json(data);
//     })
//     .catch((err) => {
//       console.log('Clarifai API error:', err);
//       res.status(400).json('unable to work with API');
//     });
// });

// Google Cloud Vision face detection endpoint
app.post('/googlevision', async (req, res) => {
  // Your actual key
  const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;
  ```

Then create a `.env` file in your backend folder:
```;
  GOOGLE_API_KEY = your_new_key_here;
  try {
    const response = await fetch(
      `https://vision.googleapis.com/v1/images:annotate?key=${GOOGLE_API_KEY}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: [
            {
              image: {
                source: {
                  imageUri: req.body.imageUrl,
                },
              },
              features: [
                {
                  type: 'FACE_DETECTION',
                },
              ],
            },
          ],
        }),
      },
    );

    const data = await response.json();
    console.log('Google Vision response:', data);
    res.json(data);
  } catch (err) {
    console.log('Google Vision error:', err);
    res.status(400).json('unable to work with Google Vision API');
  }
});

// Image proxy endpoint to bypass CORS
app.post('/imageproxy', async (req, res) => {
  try {
    const response = await fetch(req.body.imageUrl);
    const buffer = await response.buffer();
    const base64 = buffer.toString('base64');
    const contentType = response.headers.get('content-type');

    res.json({
      data: `data:${contentType};base64,${base64}`,
    });
  } catch (err) {
    console.log('Image proxy error:', err);
    res.status(400).json('unable to fetch image');
  }
});
// Start server
app.listen(3000, () => {
  console.log('Server is running on port 3000');
});
