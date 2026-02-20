const express = require("express");
const sqlite3 = require("sqlite3").verbose();
const cors = require("cors");

const app = express();
app.use(express.json()); // Permite receber JSON
app.use(cors()); // Evita erros de CORS caso teste no navegador

// Conecta ao banco (isso criará um arquivo game.db na sua pasta)
const db = new sqlite3.Database("./game.db");

// Cria a tabela 'user' se ela não existir
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS user (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT UNIQUE,
        highscore INTEGER,
        criadoEm DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
});

// Rota POST: Salva ou atualiza a pontuação do jogador
app.post("/score", (req, res) => {
  const { nome, highscore } = req.body;

  // Validação de segurança: garante que o Unity enviou os dados corretos
  if (!nome || highscore === undefined) {
    return res
      .status(400)
      .json({ error: "Nome e highscore são obrigatórios." });
  }

  // A query de Upsert (Insere ou Atualiza)
  const query = `
    INSERT INTO user (nome, highscore)
    VALUES (?, ?)
    ON CONFLICT(nome) DO UPDATE SET
    highscore = excluded.highscore
    WHERE excluded.highscore > user.highscore;
  `;

  // Executa a query
  db.run(query, [nome, highscore], function (err) {
    if (err) {
      console.error("Erro no banco:", err.message);
      return res.status(500).json({ error: "Erro interno no servidor." });
    }

    // O this.changes mostra quantas linhas foram afetadas (0 se o score novo for menor)
    if (this.changes === 0) {
      return res.json({
        success: true,
        message: "Usuário existe, mas o score não era maior.",
      });
    }

    res.json({
      success: true,
      message: "Score salvo ou atualizado com sucesso!",
    });
  });
});

// Rota GET: Retorna o Top 10
app.get("/leaderboard", (req, res) => {
  const query =
    "SELECT nome, highscore, criadoEm FROM user ORDER BY highscore DESC LIMIT 10";

  db.all(query, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.delete("/reset", (req, res) => {
  const query = "DELETE FROM user";

  db.run(query, [], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, message: "Leaderboard resetada com sucesso!" });
  });
});

// Inicia o servidor
const PORT = 3000;
app.listen(PORT, () => {
  console.log(`API rodando perfeitamente na porta ${PORT}`);
});
