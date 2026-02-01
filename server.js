const express = require('express');
const ytDl = require('yt-dlp-exec');

const app = express();
const PORT = 3000;

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// HTML UI
app.get('/', (req, res) => {
    res.send(`
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Song to MP3 Link</title>
            <style>
                body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; display: flex; justify-content: center; align-items: center; height: 100vh; background: #121212; color: white; margin: 0; }
                .container { background: #1e1e1e; padding: 2.5rem; border-radius: 12px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); width: 450px; text-align: center; }
                input { width: 100%; padding: 12px; margin-bottom: 1.5rem; border: 1px solid #333; border-radius: 6px; background: #252525; color: white; box-sizing: border-box; }
                button { background: #1db954; color: white; border: none; padding: 12px 25px; border-radius: 25px; cursor: pointer; font-weight: bold; width: 100%; transition: 0.3s; }
                button:hover { background: #1ed760; }
                #result { margin-top: 1.5rem; word-break: break-all; font-size: 0.9rem; line-height: 1.6; }
                a { color: #1db954; text-decoration: none; font-weight: bold; }
                .loader { color: #aaa; font-style: italic; }
            </style>
        </head>
        <body>
            <div class="container">
                <h2>🎵 Music Link Finder</h2>
                <input type="text" id="songName" placeholder="Enter song name (e.g. Starboy)">
                <button id="btn" onclick="getLink()">Get Audio Link</button>
                <div id="result"></div>
            </div>

            <script>
                async function getLink() {
                    const songName = document.getElementById('songName').value;
                    const resultDiv = document.getElementById('result');
                    const btn = document.getElementById('btn');
                    
                    if(!songName) return alert("Please enter a song name!");

                    btn.disabled = true;
                    btn.innerText = "Searching...";
                    resultDiv.innerHTML = '<p class="loader">Extracting direct stream link...</p>';

                    try {
                        const response = await fetch('/get-audio', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ query: songName })
                        });
                        const data = await response.json();

                        if(data.success) {
                            resultDiv.innerHTML = \`
                                <p style="color: #1db954;">✅ Success!</p>
                                <p><strong>\${data.title}</strong></p>
                                <a href="\${data.url}" target="_blank">🔗 Open / Play Audio Stream</a>
                                <p style="font-size: 0.75rem; color: #888; margin-top:15px;">Right-click the link and 'Save As' to download.</p>
                            \`;
                        } else {
                            resultDiv.innerHTML = '<p style="color: #ff4d4d;">Error: ' + data.message + '</p>';
                        }
                    } catch (err) {
                        resultDiv.innerHTML = '<p style="color: #ff4d4d;">Server connection failed!</p>';
                    } finally {
                        btn.disabled = false;
                        btn.innerText = "Get Audio Link";
                    }
                }
            </script>
        </body>
        </html>
    `);
});

// Backend API
app.post('/get-audio', async (req, res) => {
    const { query } = req.body;

    try {
        // Hum dump-single-json flag ka use karke metadata nikalenge
        const output = await ytDl(`ytsearch1:${query}`, {
            dumpSingleJson: true,
            noCheckCertificates: true,
            noWarnings: true,
            preferFreeFormats: true,
            addHeader: ['referer:youtube.com', 'user-agent:googlebot']
        });

        // Kuch cases mein output entries array mein hota hai (agar search use kiya ho)
        const info = output.entries ? output.entries[0] : output;

        if (!info || !info.url) {
            // Agar direct URL nahi mili toh formats mein se best audio dhundo
            const bestAudio = info.formats.filter(f => f.vcodec === 'none').pop();
            info.url = bestAudio ? bestAudio.url : null;
        }

        if (info && info.url) {
            res.json({
                success: true,
                url: info.url,
                title: info.title
            });
        } else {
            throw new Error("No audio stream found.");
        }

    } catch (error) {
        console.error("YT-DLP Error:", error.message);
        res.status(500).json({ success: false, message: "Could not fetch audio link." });
    }
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});