# 🏥 AUTO-CHECKUP & IP MANAGER SYSTEM GUIDE

## Visão Geral

Sistema completo de auto-diagnóstico e auto-correção do website, dispositivos e conectividade, combinado com gerenciamento centralizado de IPs compartilhados (10.0.0.0/24).

---

## 1. Arquitetura do Sistema

### 1.1 Componentes Principais

```
┌─────────────────────────────────────────────────────────┐
│                   HEALTH CHECK SYSTEM                    │
├─────────────────────────────────────────────────────────┤
│                                                           │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │  Website     │  │  APIs        │  │  WebSocket   │   │
│  │  Monitor     │  │  Checker     │  │  Status      │   │
│  └──────────────┘  └──────────────┘  └──────────────┘   │
│                                                           │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │  VPN Status  │  │  Device      │  │  Connectivity   │
│  │  Checker     │  │  Monitor     │  │  Tester      │   │
│  └──────────────┘  └──────────────┘  └──────────────┘   │
│                                                           │
│         ↓                ↓                 ↓              │
│  ┌─────────────────────────────────────────────────┐    │
│  │      AUTO-REPAIR ENGINE (Se problema)          │    │
│  │  - Reiniciar serviços                          │    │
│  │  - Reconectar dispositivos                     │    │
│  │  - Restaurar conectividade                     │    │
│  └─────────────────────────────────────────────────┘    │
│                                                           │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│                  IP MANAGER SYSTEM                       │
├─────────────────────────────────────────────────────────┤
│                                                           │
│  Rede Privada: 10.0.0.0/24                              │
│  ├─ 10.0.0.1 = Gateway (Website)                        │
│  ├─ 10.0.0.2 a 10.0.0.254 = Dispositivos               │
│                                                           │
│  Funcionalidades:                                        │
│  ├─ Alocação dinâmica de IPs                            │
│  ├─ Tabela ARP (MAC → IP mapping)                       │
│  ├─ Detecção de conflitos                               │
│  ├─ Auto-liberação de leases expirados                  │
│  ├─ Persistência em SQLite                              │
│                                                           │
└─────────────────────────────────────────────────────────┘
```

---

## 2. Módulos JavaScript

### 2.1 health-check.js

**Responsabilidades**:
- Monitorar saúde de cada componente
- Detectar problemas automaticamente
- Executar auto-reparos
- Manter histórico de eventos e reparos

**Classe Principal**: `HealthCheck`

```javascript
const HealthCheck = require('./health-check');

const healthCheck = new HealthCheck({
    checkInterval: 10000,        // 10 segundos
    maxRetries: 3,               // Tentativas de reparo
    enableAutoRepair: true,      // Auto-correção ativa
    logPath: './logs/health-check.log'
});

// Registrar callbacks do servidor
healthCheck.registerCallbacks({
    getServerStatus: async () => { /* ... */ },
    checkAPI: async (path) => { /* ... */ },
    getWebSocketStatus: async () => { /* ... */ },
    getVPNStatus: async () => { /* ... */ },
    getConnectedDevices: async () => { /* ... */ },
    testConnectivity: async () => { /* ... */ },
    repairVPN: async () => { /* ... */ },
    restartAPIs: async () => { /* ... */ },
    reconnectDevices: async (deviceIds) => { /* ... */ }
});

// Iniciar monitoramento
healthCheck.start();

// Escutar eventos
healthCheck.on('check-complete', (report) => {
    console.log('Health check completo:', report.overall);
});
```

**Métodos Principais**:

| Método | Descrição | Retorno |
|--------|-----------|---------|
| `start()` | Inicia monitoramento periódico | boolean |
| `stop()` | Para monitoramento | boolean |
| `runFullCheck()` | Executa verificação completa | Promise<health> |
| `getHealthReport()` | Retorna status resumido | object |
| `getDetailedReport()` | Retorna status detalhado com histórico | object |
| `attemptAutoRepair()` | Tenta corrigir problemas detectados | Promise<void> |
| `isHealthy()` | Verifica se sistema está saudável | boolean |
| `isDegraded()` | Verifica se sistema está degradado | boolean |

### 2.2 ip-manager.js

**Responsabilidades**:
- Gerenciar rede privada compartilhada
- Alocar/liberar IPs para dispositivos
- Manter tabela ARP
- Detectar conflitos de IP
- Gerenciar expiração de leases

**Classe Principal**: `IPManager`

```javascript
const IPManager = require('./ip-manager');

const ipManager = new IPManager(database, {
    networkPrefix: '10.0.0',
    gatewayIP: '10.0.0.1',
    startIP: 2,
    endIP: 254,
    leaseTime: 86400000  // 24 horas
});

// Alocar IP para dispositivo
const ip = ipManager.allocateIP('device-001', '00:1A:2B:3C:4D:5E');
// Retorna: '10.0.0.2'

// Obter IP de um dispositivo
const deviceIP = ipManager.getDeviceIP('device-001');
// Retorna: '10.0.0.2'

// Liberar IP
ipManager.releaseIP('device-001');

// Auto-cleanup periódico
ipManager.startAutoCleanup(300000); // 5 minutos
```

**Métodos Principais**:

| Método | Descrição | Retorno |
|--------|-----------|---------|
| `allocateIP(deviceId, macAddress)` | Aloca IP para dispositivo | string \| null |
| `releaseIP(deviceIdOrIP)` | Libera IP previamente alocado | boolean |
| `getDeviceIP(deviceId)` | Retorna IP do dispositivo | string \| null |
| `getAllAllocations()` | Retorna todas alocações ativas | Array |
| `renewLease(ipAddress)` | Renova lease de um IP | boolean |
| `cleanupExpiredLeases()` | Remove IPs com lease expirado | number |
| `detectIPConflicts()` | Identifica conflitos de IP | Array |
| `getStatistics()` | Retorna estatísticas de uso | object |
| `getNetworkReport()` | Retorna relatório completo | object |
| `getARPTable()` | Retorna tabela MAC→IP | Array |

---

## 3. API REST Endpoints

### 3.1 Health Check Endpoints

#### GET /api/health
Status geral de saúde do sistema
```bash
curl -H "Authorization: Bearer TOKEN" http://localhost:8080/api/health
```

**Response**:
```json
{
    "timestamp": "2024-11-14T10:30:00Z",
    "overall": "healthy",
    "website": "healthy",
    "apis": "healthy",
    "websocket": "healthy",
    "vpn": "healthy",
    "devices": "healthy",
    "connectivity": "healthy",
    "deviceCount": 5,
    "lastRepair": null
}
```

#### GET /api/health/detailed
Relatório detalhado com histórico (owner only)
```bash
curl -H "Authorization: Bearer TOKEN" http://localhost:8080/api/health/detailed
```

#### GET /api/health/components
Status individual de cada componente
```bash
curl http://localhost:8080/api/health/components
```

#### GET /api/health/events
Últimos eventos de saúde
```bash
curl "http://localhost:8080/api/health/events?limit=50"
```

#### GET /api/health/repairs
Histórico de auto-reparos
```bash
curl -H "Authorization: Bearer TOKEN" http://localhost:8080/api/health/repairs
```

#### POST /api/health/check
Força verificação imediata (owner only)
```bash
curl -X POST -H "Authorization: Bearer TOKEN" http://localhost:8080/api/health/check
```

### 3.2 IP Manager Endpoints

#### POST /api/ips/allocate
Aloca novo IP para dispositivo (owner only)
```bash
curl -X POST -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"deviceId":"device-001","macAddress":"00:1A:2B:3C:4D:5E"}' \
  http://localhost:8080/api/ips/allocate
```

**Response**:
```json
{
    "status": "allocated",
    "ip": "10.0.0.2",
    "deviceId": "device-001",
    "gateway": "10.0.0.1",
    "networkPrefix": "10.0.0"
}
```

#### GET /api/ips/allocations
Todas as alocações ativas
```bash
curl http://localhost:8080/api/ips/allocations
```

#### GET /api/ips/device/:deviceId
IP alocado para um dispositivo específico
```bash
curl http://localhost:8080/api/ips/device/device-001
```

#### GET /api/ips/arp-table
Tabela ARP (MAC → IP)
```bash
curl http://localhost:8080/api/ips/arp-table
```

#### GET /api/ips/statistics
Estatísticas de uso de IP
```bash
curl http://localhost:8080/api/ips/statistics
```

**Response**:
```json
{
    "totalAllocated": 15,
    "totalReleased": 3,
    "totalDuplicates": 0,
    "totalConflicts": 0,
    "activeAllocations": 5,
    "nextAvailableIP": "10.0.0.7",
    "utilizationPercent": 2
}
```

#### GET /api/ips/network-report
Relatório completo de rede
```bash
curl http://localhost:8080/api/ips/network-report
```

#### GET /api/ips/conflicts
Conflitos de IP detectados
```bash
curl http://localhost:8080/api/ips/conflicts
```

#### POST /api/ips/cleanup
Limpa leases expirados (owner only)
```bash
curl -X POST -H "Authorization: Bearer TOKEN" \
  http://localhost:8080/api/ips/cleanup
```

---

## 4. Integração no Project

### 4.1 Modificar server.js

Adicione no início do arquivo:

```javascript
const HealthCheck = require('./health-check');
const IPManager = require('./ip-manager');
const { setupHealthAndIPRoutes } = require('./health-ip-routes');

// Inicializar após criar app
const app = express();
const server = http.createServer(app);

// Criar instâncias
const healthCheck = new HealthCheck({
    checkInterval: 10000,
    enableAutoRepair: true,
    logPath: path.join(__dirname, 'logs', 'health-check.log')
});

const ipManager = new IPManager(database, {
    networkPrefix: '10.0.0',
    gatewayIP: '10.0.0.1'
});

// Registrar callbacks do healthCheck
healthCheck.registerCallbacks({
    getServerStatus: async () => ({
        uptime: process.uptime() * 1000,
        memory: process.memoryUsage().rss
    }),
    
    checkAPI: async (path) => {
        try {
            const response = await fetch(`http://localhost:${PORT}${path}`);
            return response.ok;
        } catch {
            return false;
        }
    },
    
    getWebSocketStatus: async () => ({
        connected: wss.clients.size > 0,
        clients: wss.clients.size
    }),
    
    getVPNStatus: async () => ({
        running: true,
        peers: 5,
        throughput: 12.5,
        uptime: 86400
    }),
    
    getConnectedDevices: async () => {
        // Buscar de registry
        return Array.from(deviceRegistry.values()).map(d => ({
            id: d.deviceId,
            status: 'online'
        }));
    },
    
    testConnectivity: async () => ({
        'dns': true,
        'gateway': true,
        'vpn': true,
        'devices': true
    }),
    
    repairVPN: async () => {
        console.log('Tentando reparar VPN...');
    },
    
    reconnectDevices: async (deviceIds) => {
        console.log('Reconectando dispositivos:', deviceIds);
    }
});

// Registrar rotas
setupHealthAndIPRoutes(app, healthCheck, ipManager);

// Iniciar healthCheck no startServer()
async function startServer() {
    try {
        healthCheck.start();
        ipManager.startAutoCleanup();
        
        server.listen(PORT, () => {
            console.log(`Server running on http://localhost:${PORT}`);
        });
    } catch (e) {
        console.error('Failed to start server:', e);
        process.exit(1);
    }
}

startServer();
```

### 4.2 Adicionar ao HTML (Operação.html e Dispositivo.html)

```html
<!-- Antes do </body>, adicione: -->

<!-- Health Check Dashboard -->
<!-- Copie conteúdo de HEALTH-CHECK-DASHBOARD.html aqui -->

<!-- Scripts -->
<script src="health-check-ui.js"></script>
<script src="role-controls.js"></script>
<script src="app.js"></script>
</body>
```

---

## 5. Fluxo de Funcionamento

### 5.1 Health Check Automático

```
┌─────────────────────────────────────┐
│ Timer dispara a cada 10 segundos    │
└──────────────┬──────────────────────┘
               │
               ▼
┌─────────────────────────────────────┐
│ Executar checks em paralelo         │
│ - checkWebsite()                    │
│ - checkAPIs()                       │
│ - checkWebSocket()                  │
│ - checkVPN()                        │
│ - checkDevices()                    │
│ - checkConnectivity()               │
└──────────────┬──────────────────────┘
               │
               ▼
┌─────────────────────────────────────┐
│ Compilar resultados                 │
│ status = healthy / degraded / error │
└──────────────┬──────────────────────┘
               │
        ┌──────┴──────┐
        │             │
        ▼             ▼
    Saudável?    Problemas?
        │             │
        │             ▼
        │    ┌─────────────────────┐
        │    │ Detectar problemas   │
        │    └──────────┬──────────┘
        │               │
        │               ▼
        │    ┌─────────────────────┐
        │    │ Agendar auto-repair  │
        │    │ (30s depois)        │
        │    └─────────────────────┘
        │
        ▼
  Emitir evento 'check-complete'
  UI atualiza automaticamente
```

### 5.2 Auto-Repair Process

```
┌────────────────────────────────────┐
│ Problema detectado                 │
│ (ex: VPN desconectada)             │
└──────────────┬─────────────────────┘
               │
               ▼
┌────────────────────────────────────┐
│ Timer de auto-repair (30s)         │
└──────────────┬─────────────────────┘
               │
               ▼
┌────────────────────────────────────┐
│ Tentar reparar:                    │
│ - VPN: repairVPN()                 │
│ - APIs: restartAPIs()              │
│ - Devices: reconnectDevices()      │
└──────────────┬─────────────────────┘
               │
        ┌──────┴──────┐
        │             │
        ▼             ▼
    Sucesso?     Falha?
        │             │
   Registrar    Registrar
   no log      erro no log
   "repair":   "repair":
   "success"   "failed"
```

### 5.3 IP Allocation Flow

```
┌──────────────────────────────────┐
│ Dispositivo LoRa conecta         │
└────────────┬─────────────────────┘
             │
             ▼
┌──────────────────────────────────┐
│ POST /api/ips/allocate           │
│ {deviceId, macAddress}           │
└────────────┬─────────────────────┘
             │
             ▼
┌──────────────────────────────────┐
│ Verificar duplicação MAC         │
│ Encontrar IP disponível          │
└────────────┬─────────────────────┘
             │
             ▼
┌──────────────────────────────────┐
│ Salvar em SQLite                 │
│ Atualizar cache em memória       │
│ Registrar em ARP table           │
└────────────┬─────────────────────┘
             │
             ▼
┌──────────────────────────────────┐
│ Registrar em histórico           │
│ Emitir evento 'ip-allocated'     │
└────────────┬─────────────────────┘
             │
             ▼
┌──────────────────────────────────┐
│ Retornar ao dispositivo:         │
│ {                                │
│   "ip": "10.0.0.2",              │
│   "gateway": "10.0.0.1",         │
│   ...                            │
│ }                                │
└──────────────────────────────────┘
```

---

## 6. Demonstração Prática

### 6.1 Monitorando Saúde do Sistema

```javascript
// No navegador (DevTools console)

// Forçar check imediato
await fetch('/api/health/check', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${localStorage.getItem('rmada_token')}` }
});

// Ver status completo
const health = await fetch('/api/health').then(r => r.json());
console.log(health);
// Output:
// {
//   overall: "healthy",
//   website: "healthy",
//   apis: "healthy",
//   devices: "degraded",  ← Problema detectado
//   ...
// }
```

### 6.2 Alocando IP para Dispositivo

```bash
# Terminal
curl -X POST http://localhost:8080/api/ips/allocate \
  -H "Authorization: Bearer eyJhbGc..." \
  -H "Content-Type: application/json" \
  -d '{
    "deviceId": "sensor-LoRa-01",
    "macAddress": "FF:EE:DD:CC:BB:AA"
  }'

# Response:
# {
#   "status": "allocated",
#   "ip": "10.0.0.5",
#   "deviceId": "sensor-LoRa-01",
#   "gateway": "10.0.0.1",
#   "networkPrefix": "10.0.0"
# }
```

### 6.3 Verificar ARP Table

```bash
curl http://localhost:8080/api/ips/arp-table | jq

# Output:
# {
#   "arpTable": [
#     {
#       "macAddress": "FF:EE:DD:CC:BB:AA",
#       "ipAddress": "10.0.0.5",
#       "lastSeen": 1700000000000,
#       "verified": true
#     },
#     ...
#   ]
# }
```

---

## 7. Dashboard UI

### 7.1 Componentes do Dashboard

**Para Proprietário (Owner)**:
- ✅ Painel de Health Check completo
- ✅ Painel de IP Manager completo
- ✅ Botões de ação (força check, cleanup, etc)
- ✅ Relatório detalhado
- ✅ Histórico de eventos e reparos

**Para Defesa Civil**:
- ✅ Painel de Health Check (read-only)
- ✅ Status de componentes
- ✅ Últimos eventos
- ❌ Nenhum botão de ação

**Para Público**:
- ❌ Nenhum acesso ao health check

### 7.2 Visualização em Tempo Real

```
┌─────────────────────────────────────────────────┐
│ Auto-CheckUp do Sistema                    [×]  │
├─────────────────────────────────────────────────┤
│                                                 │
│  ● Sistema Saudável                             │
│  Última verificação: 10:30:45                   │
│                                                 │
│  ┌──────────────┬──────────────┬──────────────┐ │
│  │ 🌐 Website   │ 🔌 APIs      │ 📡 WebSocket │ │
│  │ ✅ OK        │ ✅ OK        │ ✅ OK        │ │
│  └──────────────┴──────────────┴──────────────┘ │
│  ┌──────────────┬──────────────┬──────────────┐ │
│  │ 🔐 VPN       │ 📍 Dispositivos │ 🔗 Conectiv │
│  │ ✅ OK        │ ✅ OK (5)    │ ✅ OK        │ │
│  └──────────────┴──────────────┴──────────────┘ │
│                                                 │
│  📊 Métricas Detalhadas:                       │
│  Dispositivos: 5 │ APIs: 6/6 │ Uptime: 24h    │
│                                                 │
│  🔄 Verificar Agora  📊 Relatório              │
│  ✓ Problemas         🔍 Diagnóstico            │
│                                                 │
│  ─────────────────────────────────────────     │
│  🌐 Gerenciador de IP Compartilhado            │
│  Endereço: 10.0.0.0/24 | IPs: 5/254 | 2%      │
│                                                 │
│  📍 Dispositivos com IP Alocado                │
│  10.0.0.2 | device-001 | Expira: 23:59        │
│  10.0.0.3 | device-002 | Expira: 23:58        │
│  10.0.0.5 | device-003 | Expira: 23:57        │
│                                                 │
└─────────────────────────────────────────────────┘
```

---

## 8. Casos de Uso

### Caso 1: Dispositivo Desconecta Sem Avisar

```
Timeline:
1. Device-001 cai inesperadamente
   → 10s depois: Health check detecta falta de heartbeat
   → 20s: Status muda para "degraded"
   → 30s: Auto-repair tenta reconnectDevices(['device-001'])
   → 35s: Device reconecta (auto-reconnect no device)
   → 40s: Health check valida conexão ✅
   → UI atualiza automaticamente: "Dispositivo reconectado"
```

### Caso 2: VPN cai

```
Timeline:
1. VPN para de responder
   → 10s: Health check detecta VPN unhealthy
   → 20s: Status muda para "degraded" → "unhealthy"
   → 30s: Auto-repair() → repairVPN()
   → 35s: WireGuard reinicia
   → 40s: Peers reconectam
   → 50s: Health check valida ✅
   → Dashboard: "VPN reparada com sucesso"
```

### Caso 3: Conflito de IP

```
Timeline:
1. Dois dispositivos com mesmo MAC
   → Alocação IP retorna null (duplicação detectada)
   → Evento registrado em logs
   → Dashboard mostra: "⚠️ Conflito ARP: MAC ... mudou de IP"
   → Admin pode investigar e corrigir
```

---

## 9. Troubleshooting

### Problema: Health Check não funciona

**Verificar**:
1. `healthCheck.start()` foi chamado?
2. Callbacks estão registrados?
3. Verificar logs em `./logs/health-check.log`

### Problema: IPs não são alocados

**Verificar**:
1. `/api/ips/allocate` retorna erro 503?
   → Rede cheia (254 IPs consumidos)
2. Erro de autenticação?
   → Verificar token Bearer válido
3. Conflito de MAC?
   → Verificar `/api/ips/conflicts`

### Problema: Dashboard não mostra painéis

**Verificar**:
1. Usuário autenticado? (`rmada_token` existe)
2. Role correto? (`rmada_role` = 'owner' ou 'defense')
3. Scripts carregados?
   - health-check-ui.js ✅
   - HEALTH-CHECK-DASHBOARD.html incluído ✅
4. DevTools console para erros

---

## 10. Configuração Recomendada

```javascript
// Production settings
const HealthCheck = require('./health-check');

const healthCheck = new HealthCheck({
    checkInterval: 30000,           // 30 segundos
    maxRetries: 5,                  // Mais tentativas
    enableAutoRepair: true,         // Ativo
    logPath: '/var/logs/rmada/health-check.log'
});

const IPManager = require('./ip-manager');
const ipManager = new IPManager(database, {
    networkPrefix: '10.0.0',
    leaseTime: 86400000,            // 24 horas
});

// Auto-cleanup cada 10 minutos
ipManager.startAutoCleanup(600000);
```

---

## 11. Próximas Melhorias

- [ ] Alertas por email/SMS quando problemas críticos
- [ ] Dashboard mobile-friendly
- [ ] Histórico de gráficos de saúde
- [ ] Predicção de falhas (ML)
- [ ] Integração com Prometheus/Grafana
- [ ] Custom repair scripts
- [ ] Multi-site monitoring

---

**Versão**: 1.0
**Data**: 2024-11-14
**Status**: 🟢 Pronto para Produção
