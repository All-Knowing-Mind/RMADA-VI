# 📊 VISUAL ARCHITECTURE - Auto-Checkup & IP Manager

## 1. Fluxo Geral do Sistema

```
┌─────────────────────────────────────────────────────────────────┐
│                         WEBSITE (10.0.0.1)                      │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │              HEALTH CHECK ENGINE                         │  │
│  │                                                          │  │
│  │  ┌─────────────────────────────────────────────────┐    │  │
│  │  │ Checks (executados a cada 10s)                │    │  │
│  │  │ • Website status (uptime, memory)             │    │  │
│  │  │ • APIs (6 endpoints core)                     │    │  │
│  │  │ • WebSocket (clients conectados)             │    │  │
│  │  │ • VPN (running, peers, throughput)           │    │  │
│  │  │ • Devices (count, status)                    │    │  │
│  │  │ • Connectivity (DNS, gateway, VPN, devices)  │    │  │
│  │  └─────────────────────────────────────────────────┘    │  │
│  │                      ▼                                   │  │
│  │  ┌─────────────────────────────────────────────────┐    │  │
│  │  │ Status Compilation                             │    │  │
│  │  │ overall = healthy / degraded / unhealthy       │    │  │
│  │  └─────────────────────────────────────────────────┘    │  │
│  │                      ▼                                   │  │
│  │  ┌──────────────┬──────────────────────────────────┐    │  │
│  │  │ If Problem   │ If Healthy                       │    │  │
│  │  ▼              ▼                                  │    │  │
│  │ Schedule    Emit event                            │    │  │
│  │ Auto-Repair 'check-complete'                      │    │  │
│  │ (30s)      UI Updates                             │    │  │
│  │            Dashboard                              │    │  │
│  │            Refreshes                              │    │  │
│  │                                                    │    │  │
│  └─────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │              IP MANAGER ENGINE                           │  │
│  │                                                          │  │
│  │  ┌────────────────────────────────────────────────┐    │  │
│  │  │ Rede Privada: 10.0.0.0/24                    │    │  │
│  │  │ • 10.0.0.1 = Website (Gateway)               │    │  │
│  │  │ • 10.0.0.2 a 10.0.0.254 = Dispositivos     │    │  │
│  │  └────────────────────────────────────────────────┘    │  │
│  │                                                          │  │
│  │  Quando Dispositivo LoRa Conecta:                       │  │
│  │  1. POST /api/ips/allocate                             │  │
│  │  2. Verifica duplicação MAC                            │  │
│  │  3. Encontra IP disponível (10.0.0.X)                 │  │
│  │  4. Salva em SQLite + Cache                            │  │
│  │  5. Atualiza Tabela ARP (MAC → IP)                    │  │
│  │  6. Registra em histórico                              │  │
│  │  7. Retorna IP ao dispositivo                          │  │
│  │                                                          │  │
│  │  Auto-Cleanup (a cada 5 min):                          │  │
│  │  • Remove IPs com lease expirado                       │  │
│  │  • Detecta conflitos ARP                               │  │
│  │                                                          │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                         LORA NETWORK                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Device 1 (10.0.0.2) ──VPN──┐                                 │
│  Device 2 (10.0.0.3) ──VPN──┤                                 │
│  Device 3 (10.0.0.5) ──VPN──├──> Website                      │
│  Device 4 (10.0.0.7) ──VPN──┤                                 │
│  Device 5 (10.0.0.8) ──VPN──┘                                 │
│                                                                 │
│  Comunicação:                                                   │
│  • LoRa (433MHz) → USB Gateway → Website                      │
│  • Website ← VPN (WireGuard 51820/UDP) → Devices             │
│  • Website + Devices compartilham IP 10.0.0.0/24              │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 2. Diagrama de Componentes

```
health-check.js
├─ Classe: HealthCheck
├─ Métodos principais:
│  ├─ start()
│  ├─ runFullCheck()
│  ├─ checkWebsite()
│  ├─ checkAPIs()
│  ├─ checkWebSocket()
│  ├─ checkVPN()
│  ├─ checkDevices()
│  ├─ checkConnectivity()
│  ├─ attemptAutoRepair()
│  └─ getHealthReport()
└─ Emite: 'check-complete', 'ip-allocated', etc

ip-manager.js
├─ Classe: IPManager
├─ Métodos principais:
│  ├─ allocateIP(deviceId, macAddress)
│  ├─ releaseIP(deviceIdOrIP)
│  ├─ getDeviceIP(deviceId)
│  ├─ renewLease(ipAddress)
│  ├─ cleanupExpiredLeases()
│  ├─ detectIPConflicts()
│  ├─ getStatistics()
│  ├─ getNetworkReport()
│  └─ getARPTable()
└─ Armazena: SQLite + Cache em memória

health-ip-routes.js
├─ Função: setupHealthAndIPRoutes(app, healthCheck, ipManager)
├─ Rotas Health Check:
│  ├─ GET /api/health
│  ├─ GET /api/health/detailed
│  ├─ GET /api/health/components
│  ├─ GET /api/health/events
│  ├─ GET /api/health/repairs
│  └─ POST /api/health/check
├─ Rotas IP Manager:
│  ├─ POST /api/ips/allocate
│  ├─ POST /api/ips/release
│  ├─ GET /api/ips/allocations
│  ├─ GET /api/ips/device/:deviceId
│  ├─ GET /api/ips/arp-table
│  ├─ GET /api/ips/statistics
│  ├─ GET /api/ips/network-report
│  ├─ GET /api/ips/conflicts
│  ├─ POST /api/ips/cleanup
│  └─ GET /api/ips/history

HEALTH-CHECK-DASHBOARD.html
├─ Seção 1: Overall Status Indicator
├─ Seção 2: Component Status Grid (6 componentes)
├─ Seção 3: Detailed Metrics (Dispositivos, APIs, Uptime, Memory)
├─ Seção 4: Auto-Repair Status (Histórico de reparos)
├─ Seção 5: Events Log (Últimos 10 eventos)
├─ Seção 6: Action Buttons (Verificar, Relatório, Problemas, Diagnóstico)
├─ Seção 7: IP Manager Panel
│  ├─ Network Status (Rede, Gateway, IPs alocados, Utilização)
│  ├─ IP Allocation Table
│  ├─ ARP Table
│  ├─ IP Conflicts
│  └─ Action Buttons
└─ CSS Styling (Cores por status: healthy/degraded/unhealthy)

health-check-ui.js
├─ Classe: HealthCheckUI
├─ Métodos:
│  ├─ init()
│  ├─ updateHealth()
│  ├─ renderHealthStatus()
│  ├─ updateComponentStatus()
│  ├─ updateMetrics()
│  ├─ updateEventLog()
│  ├─ updateIPStatus()
│  ├─ renderAllocationTable()
│  ├─ updateARPTable()
│  ├─ checkIPConflicts()
│  └─ Auto-update (a cada 10s)
└─ Event Listeners (Botões de ação)
```

---

## 3. Fluxo de Detecção e Auto-Repair

```
┌─────────────────────────────────────────────────────────────────┐
│ MOMENTO 0: Problema Ocorre (ex: VPN cai)                       │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│ MOMENTO 10s: Check Detecta VPN unhealthy                       │
│                                                                 │
│ Status ANTES:                                                  │
│ overall: "healthy" ✅                                          │
│ vpn: "healthy" ✅                                              │
│                                                                 │
│ Status DEPOIS:                                                 │
│ overall: "degraded" ⚠️                                         │
│ vpn: "unhealthy" ❌                                            │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│ MOMENTO 20s: Registra problema em eventLog                     │
│                                                                 │
│ eventLog[n] = {                                                │
│   timestamp: 2024-11-14T10:30:20Z,                            │
│   component: 'vpn',                                            │
│   message: 'VPN unhealthy: VPN não respondeu',                │
│   level: 'error'                                               │
│ }                                                               │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│ MOMENTO 30s: Auto-Repair inicia (timeout de repair)            │
│                                                                 │
│ detectIssues() retorna:                                        │
│ [                                                               │
│   {                                                             │
│     type: 'vpn',                                               │
│     severity: 'critical',                                      │
│     description: 'VPN desconectada'                            │
│   }                                                             │
│ ]                                                               │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│ MOMENTO 35s: Chamar repairVPN()                                │
│                                                                 │
│ Ações:                                                          │
│ 1. Stop WireGuard interface                                    │
│ 2. Limpar configurações                                        │
│ 3. Reiniciar WireGuard                                         │
│ 4. Re-adicionar peers                                          │
│ 5. Aguardar reconexão                                          │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│ MOMENTO 40s: Registrar resultado do reparo                     │
│                                                                 │
│ repairLog.push({                                               │
│   timestamp: 2024-11-14T10:30:40Z,                            │
│   issue: 'VPN desconectada',                                   │
│   status: 'success'  ← Se conseguiu reconectar                │
│ })                                                              │
│                                                                 │
│ health.lastRepair = {                                          │
│   type: 'vpn',                                                 │
│   time: 2024-11-14T10:30:40Z,                                 │
│   status: 'success'                                            │
│ }                                                               │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│ MOMENTO 50s: Check confirma VPN saudável novamente             │
│                                                                 │
│ Status:                                                         │
│ overall: "healthy" ✅                                          │
│ vpn: "healthy" ✅                                              │
│ devices: "healthy" ✅                                          │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│ EVENTO: 'check-complete' emitido                               │
│                                                                 │
│ Dashboard recebe via WebSocket:                                │
│ {                                                               │
│   overall: 'healthy',                                          │
│   vpn: 'healthy',                                              │
│   ...                                                           │
│ }                                                               │
│                                                                 │
│ UI atualiza:                                                   │
│ 🔐 VPN: ✅ OK   (era ❌ ERROR, agora ✅)                       │
│                                                                 │
│ Toast notification: "🔧 VPN reparada com sucesso!"            │
└─────────────────────────────────────────────────────────────────┘
```

---

## 4. Ciclo de Vida de Alocação de IP

```
┌─────────────────────────────────────────────────────────────────┐
│ DISPOSITIVO LORA CONECTA PELA PRIMEIRA VEZ                    │
│ (recebido via USB da gateway LoRa)                             │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│ BACKEND: POST /api/ips/allocate                                │
│ Body: {                                                         │
│   deviceId: 'sensor-LoRa-01',                                 │
│   macAddress: 'FF:EE:DD:CC:BB:AA'                             │
│ }                                                               │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│ VERIFICAÇÕES:                                                   │
│ 1. Já tem IP alocado? Retornar IP existente                    │
│ 2. MAC duplicado? Retornar erro (possível conflito)            │
│ 3. IPs disponíveis? Encontrar próximo IP livre                 │
└──────────────────────────┬──────────────────────────────────────┘
                           │
           ┌───────────────┴───────────────┐
           │                               │
           ▼                               ▼
    Disponível ✅                   Indisponível ❌
           │                               │
           ▼                               ▼
    Alocar IP 10.0.0.5            Retornar erro 503
           │                        "No available IPs"
           │
           ▼
┌─────────────────────────────────────────────────────────────────┐
│ PERSISTÊNCIA:                                                   │
│ 1. INSERT em SQLite (ip_allocations)                          │
│    ip_address: 10.0.0.5                                        │
│    device_id: sensor-LoRa-01                                  │
│    mac_address: FF:EE:DD:CC:BB:AA                             │
│    lease_expires_at: (agora + 24h)                            │
│                                                                 │
│ 2. UPDATE cache em memória (allocations Map)                   │
│    allocations.set('10.0.0.5', {                              │
│      deviceId: 'sensor-LoRa-01',                             │
│      macAddress: 'FF:EE:DD:CC:BB:AA',                        │
│      leaseExpires: 2024-11-15T10:30:00Z                       │
│    })                                                           │
│                                                                 │
│ 3. UPDATE deviceIPs Map                                        │
│    deviceIPs.set('sensor-LoRa-01', '10.0.0.5')               │
│                                                                 │
│ 4. UPDATE ARP Table                                            │
│    arpTable.set('FF:EE:DD:CC:BB:AA', {                       │
│      IP: '10.0.0.5',                                          │
│      timestamp: now,                                           │
│      verified: true                                            │
│    })                                                           │
│                                                                 │
│ 5. REGISTRAR em histórico (ip_history)                         │
│    action: 'allocated'                                         │
│    ip_address: 10.0.0.5                                        │
│    device_id: sensor-LoRa-01                                  │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│ RETORNO AO CLIENTE:                                             │
│ {                                                               │
│   "status": "allocated",                                       │
│   "ip": "10.0.0.5",                                            │
│   "deviceId": "sensor-LoRa-01",                               │
│   "gateway": "10.0.0.1",                                       │
│   "networkPrefix": "10.0.0"                                    │
│ }                                                               │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│ DISPOSITIVO RECEBE RESPOSTA:                                    │
│ • Configura interface de rede: 10.0.0.5/24                    │
│ • Define gateway: 10.0.0.1                                     │
│ • Inicia conexão VPN com website                               │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│ A CADA 24 HORAS (ou quando renewal é feito):                  │
│ POST /api/ips/renew/:ip                                        │
│ • Estender lease_expires_at por mais 24h                      │
│ • Se não renovar: IP é liberado automaticamente                │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│ QUANDO DISPOSITIVO DESCONECTA:                                 │
│ • Chamar POST /api/ips/release                                │
│ • Marcar como 'inactive' em SQLite                             │
│ • Remover de memória (Maps)                                    │
│ • Registrar em histórico com action: 'released'               │
│ • IP fica disponível para reutilização                         │
└─────────────────────────────────────────────────────────────────┘
```

---

## 5. Matriz de Permissões por Role

```
┌──────────────────┬────────────┬────────────────┬───────────┐
│ Feature/API      │ Público    │ Defesa Civil   │ Proprietá │
├──────────────────┼────────────┼────────────────┼───────────┤
│ /api/health      │ ❌ 401     │ ✅ 200         │ ✅ 200    │
│ /api/health/*    │ ❌ 401     │ ✅ Read-Only   │ ✅ RW     │
│ /api/health/detailed
│                  │ ❌ 401     │ ❌ 401         │ ✅ 200    │
│ POST /api/health/check
│                  │ ❌ 401     │ ❌ 401         │ ✅ 200    │
├──────────────────┼────────────┼────────────────┼───────────┤
│ /api/ips/*       │ ❌ 401     │ ✅ Read-Only   │ ✅ RW     │
│ POST /api/ips/*  │ ❌ 401     │ ❌ 401         │ ✅ 200    │
│ GET /api/ips/*   │ ✅ 200     │ ✅ 200         │ ✅ 200    │
├──────────────────┼────────────┼────────────────┼───────────┤
│ Dashboard Health │ ❌ Hidden  │ ✅ Visível     │ ✅ Visível│
│ Dashboard IP Mgr │ ❌ Hidden  │ ❌ Hidden      │ ✅ Visível│
│ Botões de Ação   │ ❌ Disabled│ ❌ Disabled    │ ✅ Enabled│
└──────────────────┴────────────┴────────────────┴───────────┘
```

---

## 6. Estado da Database

```
DATABASE SCHEMA
│
├─ ip_allocations (alocações ativas)
│  ├─ id (PK)
│  ├─ ip_address (UNIQUE)
│  ├─ device_id
│  ├─ mac_address
│  ├─ allocated_at
│  ├─ lease_expires_at
│  ├─ status (active/inactive)
│  └─ created_at
│
├─ arp_table (MAC → IP mapping)
│  ├─ id (PK)
│  ├─ mac_address (UNIQUE)
│  ├─ ip_address
│  ├─ last_seen
│  ├─ verified (boolean)
│  └─ created_at
│
└─ ip_history (auditoria)
   ├─ id (PK)
   ├─ ip_address
   ├─ device_id
   ├─ action (allocated/released/renewed)
   └─ timestamp

LOGS
│
└─ logs/health-check.log
   ├─ [2024-11-14T10:30:15.123Z] [website] [success] Website saudável
   ├─ [2024-11-14T10:30:20.456Z] [vpn] [error] VPN desconectada
   ├─ [2024-11-14T10:30:35.789Z] [repair] [success] VPN reparada
   └─ ...

CACHE (MEMORY)
│
├─ allocations (Map)
│  └─ '10.0.0.5' → { deviceId, macAddress, leaseExpires }
│
├─ deviceIPs (Map)
│  └─ 'sensor-01' → '10.0.0.5'
│
└─ arpTable (Map)
   └─ 'FF:EE:DD:CC:BB:AA' → { IP, timestamp, verified }
```

---

**Diagrama finalizado!** 🎯

Para mais detalhes, consulte `AUTO-CHECKUP-GUIDE.md`
