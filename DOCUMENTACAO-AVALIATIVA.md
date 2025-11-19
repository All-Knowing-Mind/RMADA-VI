# DOCUMENTAÇÃO COMPLETA DO RMADA WEBSITE

## 1. VPN com Earthly, Docker e Dilithium

### Como funciona
- O sistema utiliza containers Docker para isolar e rodar serviços de VPN (WireGuard, Lightway e Dilithium).
- O Earthly é usado para automatizar o build e deploy dos containers.
- O Dilithium é um protocolo de VPN pós-quântica, usado para comunicação segura entre dispositivos e o backend.

### Comandos principais
```bash
# Build e deploy com Earthly
sudo apt install earthly docker.io
sudo earthly +all

# Subir containers manualmente
sudo docker-compose up -d

# Exemplo de Dockerfile para WireGuard
FROM linuxserver/wireguard
ENV PUID=1000 PGID=1000 TZ=America/Sao_Paulo
VOLUME /config

# Exemplo de comando para Dilithium
./dilithium-vpn --config dilithium.conf
```

---

## 2. Sistema de Autenticação (Proprietário e Defesa Civil)

### Como funciona
- Usuários se cadastram como Proprietário (com código especial) ou Defesa Civil (com código de acesso).
- O backend gera tokens JWT para autenticação e controle de sessão.
- O frontend exibe modais de login/registro e controla o acesso às funções.

### Código relevante
- **Backend (Node.js/Express):**
```js
// Registro de proprietário
app.post('/api/register-owner', async (req, res) => { /* ... */ });
// Login Defesa Civil
app.post('/api/login-defense', async (req, res) => { /* ... */ });
```
- **Frontend:**
```js
// Chamada de registro
fetch('/api/register-owner', { method: 'POST', body: ... })
// Chamada de login defesa
fetch('/api/login-defense', { method: 'POST', body: ... })
```

---

## 3. Sistema de Geração e Controle de IP

### Como funciona
- O backend gerencia um pool de IPs (ex: 10.0.0.0/24) para os dispositivos conectados.
- Cada dispositivo recebe um IP único ao se conectar.
- O sistema controla leases, libera IPs não usados e mantém uma tabela ARP.

### Código relevante
```js
// Alocação de IP
const ip = ipManager.allocateIP(deviceId);
// Liberação de IP
ipManager.releaseIP(deviceId);
```

---

## 4. Sistema de AutoCheckup e AutoCorreção

### Como funciona
- O backend executa verificações periódicas de saúde dos dispositivos (ping, status, uso de CPU/memória).
- Se detectar falha, tenta auto-reparar (ex: reiniciar serviço, resetar conexão VPN).
- Gera alertas automáticos no frontend.

### Código relevante
```js
// health-check.js
HealthCheck.start();
// Emite eventos de alerta
healthCheck.on('alert', (msg) => { /* ... */ });
```

---

## 5. Sistema de Gráficos dos Dispositivos

### Como funciona
- O frontend exibe gráficos (2D ou 3D) em tempo real para cada dispositivo.
- Os dados são recebidos via WebSocket e atualizam os gráficos instantaneamente.
- Se o valor/ângulo ultrapassar o limite, um alerta é exibido.

### Código relevante
```js
// Recebendo dados via WebSocket
socket.onmessage = (evt) => {
  const data = JSON.parse(evt.data);
  processIncoming(data); // Atualiza gráfico e alerta
};

// Atualização do gráfico
addPointToChart(idx, value);
// Ou updateDevice3D(idx, pitch, roll, yaw);
```

---

## 6. Conexão dos Dispositivos ao WebSite (WebSocket)

### Como funciona
- O backend expõe um endpoint WebSocket (ex: ws://localhost:8080).
- Dispositivos reais (via LoRa ou outro gateway) enviam dados para o backend, que repassa via WebSocket para o frontend.
- O frontend processa e exibe os dados em tempo real.

### Código relevante
```js
// Backend (Node.js)
const wss = new WebSocket.Server({ port: 8080 });
wss.on('connection', ws => {
  ws.on('message', msg => {
    // Processa e repassa para todos os clientes conectados
    wss.clients.forEach(client => client.send(msg));
  });
});

// Frontend
const socket = new WebSocket('ws://localhost:8080');
socket.onmessage = (evt) => { processIncoming(JSON.parse(evt.data)); };
```

---

## 7. Banco de Dados com SQLite

### Como funciona
- O SQLite armazena usuários, dispositivos, sessões, telemetria, VPN peers e logs de API.
- O backend faz queries SQL para autenticação, registro de dispositivos, logs e leitura de dados.

### Comandos principais
```bash
# Criar banco de dados
sqlite3 rmada.db < database-schema.sql

# Consultar dados
sqlite3 rmada.db
> SELECT * FROM users;
> SELECT * FROM devices;
```

### Exemplo de query no backend
```js
// Buscar dispositivos
const rows = await db.all('SELECT * FROM devices WHERE status = ?', ['active']);
```

---

## O que usar para rodar cada parte do sistema

### 1. Backend (Servidor Node.js)
- **Aplicativo:** VS Code ou qualquer editor de código + terminal (cmd, PowerShell ou bash)
- **Como rodar:**
  1. Abra o terminal na pasta do projeto.
  2. Instale as dependências:
     ```bash
     npm install
     ```
  3. Inicie o servidor:
     ```bash
     node server.js
     ```
  4. O backend ficará ouvindo as conexões HTTP e WebSocket.

### 2. Banco de Dados (SQLite)
- **Aplicativo:** Terminal + SQLite3 (CLI) ou DB Browser for SQLite (GUI)
- **Como rodar:**
  1. Execute o comando para criar o banco:
     ```bash
     sqlite3 rmada.db < database-schema.sql
     ```
  2. Para visualizar/editar, abra o arquivo `rmada.db` no DB Browser for SQLite.

### 3. VPN (WireGuard, Lightway, Dilithium)
- **Aplicativo:** Terminal + Docker Desktop (GUI) ou Docker CLI + Earthly
- **Como rodar:**
  1. Instale Docker Desktop e Earthly.
  2. Execute:
     ```bash
     sudo earthly +all
     # ou
     sudo docker-compose up -d
     ```
  3. Os containers de VPN serão inicializados automaticamente.

### 4. Frontend (Website)
- **Aplicativo:** Navegador web (Chrome, Edge, Firefox, etc.)
- **Como rodar:**
  1. Com o backend rodando, abra o arquivo `Início.html` ou acesse `http://localhost:3000` (ou porta configurada) no navegador.
  2. O frontend se conecta automaticamente ao backend via WebSocket.

### 5. Dispositivos (LoRa ou Simulação)
- **Aplicativo:**
  - Para dispositivos reais: microcontrolador com firmware LoRa configurado para enviar dados ao backend.
  - Para simulação: use o próprio site (modo simulação) ou scripts de teste em Node.js/Python.
- **Como rodar:**
  1. Dispositivos reais: configure para enviar dados para o IP/porta do backend.
  2. Simulação: basta abrir o site, que simula dados automaticamente se não houver conexão real.

### 6. Monitoramento e AutoCheckup
- **Aplicativo:** Backend Node.js (já incluso no servidor principal)
- **Como rodar:**
  - O sistema de auto-checkup e auto-correção roda automaticamente junto com o backend.

---

## Resumo rápido de aplicativos necessários
- **VS Code** (ou outro editor) — para editar e visualizar código.
- **Terminal** (cmd, PowerShell, bash) — para rodar comandos Node.js, Docker, Earthly e SQLite.
- **Docker Desktop** — para containers de VPN.
- **Earthly** — para build automatizado dos containers.
- **Navegador Web** — para acessar o site e visualizar os gráficos.
- **DB Browser for SQLite** (opcional) — para visualizar o banco de dados.
- **Dispositivos LoRa** (opcional) — para uso real.

Assim, basta abrir o terminal, rodar os comandos indicados para cada parte, abrir o navegador e o sistema estará operacional!

---

## Resumo
O RMADA Website integra autenticação segura, VPN pós-quântica, controle de IP, monitoramento e auto-reparo de dispositivos, gráficos em tempo real e persistência de dados, tudo orquestrado por containers Docker/Earthly e banco SQLite. Cada componente pode ser customizado conforme a necessidade do projeto.
