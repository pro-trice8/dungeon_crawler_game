require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const twilio = require('twilio');
const GameState = require('./gameLogic');

const app = express();
app.use(bodyParser.urlencoded({ extended: false }));
app.use(express.static('.'));

// Twilio credentials (replace with your own)
const accountSid = process.env.TWILIO_ACCOUNT_SID || 'your_account_sid';
const authToken = process.env.TWILIO_AUTH_TOKEN || 'your_auth_token';
const twilioNumber = process.env.TWILIO_WHATSAPP_NUMBER || 'whatsapp:+1234567890';

const client = twilio(accountSid, authToken);

// Store game states per user (phone number as key)
const games = new Map();

app.post('/webhook', (req, res) => {
    const from = req.body.From;
    const body = req.body.Body.trim();
    
    console.log(`Message from ${from}: ${body}`);
    
    let responseMessage = '';
    
    // Get or create game for user
    if (!games.has(from)) {
        games.set(from, new GameState());
        responseMessage = "Welcome to Dungeon Crawler! Send ↑ ↓ ← → to move, 'new' for new game, 'help' for commands.\n\n";
    }
    
    const game = games.get(from);
    
    if (game.gameState === 'defeat') {
        if (body.toLowerCase() === 'new') {
            game.reset();
            responseMessage = "New game started!\n\n";
        } else {
            responseMessage = "Game Over! Send 'new' to start a new game.\n\n";
        }
    } else if (game.gameState === 'victory') {
        if (body.toLowerCase() === 'new') {
            game.reset();
            responseMessage = "New game started!\n\n";
        } else {
            responseMessage = "Victory! You collected all treasures. Send 'new' to start a new game.\n\n";
        }
    } else {
        // Process commands
        let commandResult = null;
        
        switch (body) {
            case '↑':
                commandResult = game.movePlayer(0, -1);
                break;
            case '↓':
                commandResult = game.movePlayer(0, 1);
                break;
            case '←':
                commandResult = game.movePlayer(-1, 0);
                break;
            case '→':
                commandResult = game.movePlayer(1, 0);
                break;
            case 'new':
                game.reset();
                responseMessage = "New dungeon generated!\n\n";
                break;
            case 'help':
                responseMessage = "Commands:\n↑ ↓ ← → : Move\nnew : New game\nhelp : This message\n\n";
                break;
            default:
                responseMessage = "Invalid command. Send 'help' for commands.\n\n";
        }
        
        if (commandResult) {
            responseMessage += commandResult.message + "\n\n";
        }
    }
    
    // Add current status and map
    responseMessage += game.getStatus() + "\n\n" + game.getAsciiMap();
    
    // Send response
    client.messages.create({
        from: twilioNumber,
        to: from,
        body: responseMessage
    }).then(() => {
        res.status(200).send('OK');
    }).catch(err => {
        console.error(err);
        res.status(500).send('Error');
    });
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
    console.log(`Server running on port ${port}`);
    console.log('Make sure to set up your Twilio webhook to point to /webhook');
});
