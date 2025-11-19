# 💡 PRACTICAL EXAMPLES - Auto-Checkup & IP Manager

## 1. Exemplos de Uso do Health Check

### 1.1 Monitorar Status do Sistema no Console

```javascript
// No navegador, abra DevTools (F12) e execute:

// Verificar saúde geral
const health = await fetch('/api/health').then(r => r.json());
console.table(health);
// Output:
// overall: "healthy"
// website: "healthy"
// apis: "healthy"
// devices: "healthy"

// Forçar verificação imediata
await fetch('/api/health/check', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${localStorage.getItem('rmada_token')}` }
});

// Ver eventos recentes
const events = await fetch('/api/health/events?limit=10').then(r => r.json());
console.log(events.events.map(e => `[${e.component}] ${e.message}`));
// Output:
// [website] Website saudável - Uptime: 3600000ms
// [apis] APIs: 6/6 saudáveis
// [vpn] VPN: 5 peers, Throughput: 12.5 Mbps
```

### 1.2 Registrar Callbacks de Auto-Repair

```javascript
// Em server.js, antes de healthCheck.start()

healthCheck.registerCallback('repairVPN', async () => {
    console.log('[AUTO-REPAIR] Iniciando reparo VPN...');
    
    try {
        // Parar WireGuard
        await new Promise(resolve => {
            exec('wg-quick down wg0', (err) => {
                console.log('WireGuard parado');
                resolve();
            });
        });
        
        // Aguardar 2 segundos
        await new Promise(r => setTimeout(r, 2000));
        
        // Reiniciar WireGuard
        await new Promise(resolve => {
            exec('wg-quick up wg0', (err) => {
                console.log('WireGuard reiniciado');
                resolve();
            });
        });
        
        console.log('[AUTO-REPAIR] VPN reparada com sucesso!');
        return true;
        
    } catch (err) {
        console.error('[AUTO-REPAIR] Erro ao reparar VPN:', err);
        return false;
    }
});

healthCheck.registerCallback('reconnectDevices', async (deviceIds) => {
    console.log(`[AUTO-REPAIR] Reconectando ${deviceIds.length} dispositivos...`);
    
    for (const deviceId of deviceIds) {
        try {
            // Enviar comando ao dispositivo para reconectar
            const ip = ipManager.getDeviceIP(deviceId);
            if (ip) {
                // Attempt ping or restart connection
                console.log(`[AUTO-REPAIR] Tentando reconectar ${deviceId} em ${ip}`);
            }
        } catch (err) {
            console.error(`[AUTO-REPAIR] Erro reconectando ${deviceId}:`, err);
        }
    }
    
    return true;
});
```

### 1.3 Lidar com Problemas Detectados

```javascript
// Exemplo: Quando VPN está offline

// Opção 1: Verificar automaticamente via API
setInterval(async () => {
    const health = await fetch('/api/health').then(r => r.json());
    
    if (health.vpn === 'unhealthy') {
        console.warn('⚠️ VPN OFFLINE! Notificando administrador...');
        
        // Enviar email/SMS
        await fetch('/api/notify', {
            method: 'POST',
            body: JSON.stringify({
                severity: 'critical',
                component: 'vpn',
                message: 'VPN desconectada! Auto-repair em andamento.'
            })
        });
    }
}, 5000);

// Opção 2: Escutar eventos do servidor
const socket = new WebSocket(`ws://localhost:8080?token=${token}`);

socket.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    
    if (msg.type === 'health-check-complete') {
        if (msg.health.overall !== 'healthy') {
            console.warn('Sistema não está saudável:', msg.health);
        }
    }
});
```

---

## 2. Exemplos de Uso do IP Manager

### 2.1 Alocar IP para Novo Dispositivo

```bash
# Terminal / PowerShell

# Quando dispositivo LoRa conecta
curl -X POST http://localhost:8080/api/ips/allocate \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "deviceId": "sensor-temp-01",
    "macAddress": "11:22:33:44:55:66"
  }'

# Response:
# {
#   "status": "allocated",
#   "ip": "10.0.0.2",
#   "deviceId": "sensor-temp-01",
#   "gateway": "10.0.0.1",
#   "networkPrefix": "10.0.0"
# }
```

### 2.2 Verificar IP de um Dispositivo

```bash
curl http://localhost:8080/api/ips/device/sensor-temp-01

# Response:
# {
#   "deviceId": "sensor-temp-01",
#   "ip": "10.0.0.2"
# }

# Dispositivo agora pode se comunicar com:
# - Website (10.0.0.1)
# - Outros dispositivos (10.0.0.3, 10.0.0.5, etc)
# Via VPN WireGuard
```

### 2.3 Ver Todas as Alocações Ativas

```bash
curl http://localhost:8080/api/ips/allocations

# Response:
# {
#   "allocations": [
#     {
#       "ip": "10.0.0.2",
#       "deviceId": "sensor-temp-01",
#       "macAddress": "11:22:33:44:55:66",
#       "allocatedAt": 1700000000000,
#       "leaseExpires": "2024-11-15T10:30:00.000Z"
#     },
#     {
#       "ip": "10.0.0.3",
#       "deviceId": "sensor-umidade-02",
#       "macAddress": "AA:BB:CC:DD:EE:FF",
#       "allocatedAt": 1700000100000,
#       "leaseExpires": "2024-11-15T10:35:00.000Z"
#     }
#   ],
#   "total": 2
# }
```

### 2.4 Monitorar Tabela ARP (Detecção de Conflitos)

```javascript
// No console do navegador

async function checkARPTable() {
    const arp = await fetch('/api/ips/arp-table').then(r => r.json());
    
    console.table(arp.arpTable);
    // Output:
    // | MAC               | IP       | Verificado |
    // |---|---|---|
    // | 11:22:33:44:55:66 | 10.0.0.2 | true       |
    // | AA:BB:CC:DD:EE:FF | 10.0.0.3 | true       |
}

// Verificar conflitos
async function detectConflicts() {
    const conflicts = await fetch('/api/ips/conflicts').then(r => r.json());
    
    if (conflicts.total > 0) {
        console.warn('⚠️ Conflitos de IP detectados!');
        conflicts.conflicts.forEach(c => {
            console.log(`${c.message}`);
        });
    } else {
        console.log('✅ Nenhum conflito de IP');
    }
}

checkARPTable();
detectConflicts();
```

### 2.5 Renovar Lease de um Dispositivo

```bash
# Estender lease por mais 24 horas
curl -X POST http://localhost:8080/api/ips/renew/10.0.0.2 \
  -H "Authorization: Bearer YOUR_TOKEN"

# Response:
# {
#   "status": "renewed",
#   "ip": "10.0.0.2"
# }

# Se não renovar a cada 24h, IP é automaticamente liberado
```

### 2.6 Liberar IP de um Dispositivo Desconectado

```bash
# Opção 1: Usar deviceId
curl -X POST http://localhost:8080/api/ips/release \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"deviceId": "sensor-temp-01"}'

# Opção 2: Usar IP
curl -X POST http://localhost:8080/api/ips/release \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"ip": "10.0.0.2"}'

# Response:
# {
#   "status": "released",
#   "target": "sensor-temp-01"
# }

# IP 10.0.0.2 agora está disponível para outro dispositivo
```

---

## 3. Exemplos Integrados (Real-World Scenarios)

### Cenário 1: Onboarding Automático de Dispositivo LoRa

```javascript
// Em device-registry-init.js ou nova função

async function onboardLoRaDevice(deviceData) {
    console.log('[ONBOARD] Novo dispositivo LoRa:', deviceData.deviceId);
    
    try {
        // 1. Alocar IP para dispositivo
        const allocatedIP = ipManager.allocateIP(
            deviceData.deviceId,
            deviceData.macAddress
        );
        
        if (!allocatedIP) {
            throw new Error('Falha ao alocar IP (rede cheia?)');
        }
        
        console.log(`[ONBOARD] IP alocado: ${allocatedIP}`);
        
        // 2. Registrar no device registry
        await deviceRegistryModule.registerDevice({
            device_id: deviceData.deviceId,
            allocated_ip: allocatedIP,
            mac_address: deviceData.macAddress,
            owner_id: deviceData.ownerId
        });
        
        // 3. Adicionar ao WireGuard
        addWireguardPeer(deviceData.deviceId, deviceData.wg_pubkey, allocatedIP);
        
        // 4. Retornar configuração ao dispositivo
        return {
            status: 'onboarded',
            ip: allocatedIP,
            gateway: '10.0.0.1',
            vpn_port: 51820,
            website: 'https://website.com'
        };
        
    } catch (err) {
        console.error('[ONBOARD] Erro ao onboard dispositivo:', err);
        throw err;
    }
}

// Usar quando dispositivo conecta via LoRa
app.post('/api/device-onboard', async (req, res) => {
    try {
        const result = await onboardLoRaDevice(req.body);
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});
```

### Cenário 2: Resposta Automática a Failover

```javascript
// Quando VPN detecta que dispositivo desconectou

healthCheck.on('device-disconnected', async (deviceId) => {
    console.warn(`[FAILOVER] Dispositivo ${deviceId} desconectou!`);
    
    try {
        // 1. Registrar tentativa de reconexão
        const device = deviceRegistry.get(deviceId);
        
        // 2. Aguardar reconexão (5 segundos)
        await new Promise(r => setTimeout(r, 5000));
        
        // 3. Fazer health check no dispositivo
        const healthCheck = await testConnectivity(device.wg_ip);
        
        if (!healthCheck) {
            // 4. Se ainda offline, liberar IP (será reatribuído na reconexão)
            ipManager.releaseIP(deviceId);
            
            // 5. Notificar proprietário
            await notifyOwner({
                severity: 'warning',
                message: `Dispositivo ${deviceId} offline. Aguardando reconexão.`
            });
        } else {
            // 6. Se reconectou, não fazer nada
            console.log(`[FAILOVER] ${deviceId} reconectou automaticamente ✅`);
        }
        
    } catch (err) {
        console.error('[FAILOVER] Erro em failover:', err);
    }
});
```

### Cenário 3: Relatório de Saúde Automático

```javascript
// Enviar relatório de saúde a cada 1 hora

setInterval(async () => {
    try {
        const report = healthCheck.getDetailedReport();
        
        // Filtrar apenas para log se houver problemas
        const hasProblems = report.health.overall !== 'healthy';
        
        if (hasProblems) {
            console.log('📊 HEALTH REPORT COM PROBLEMAS:');
            console.table({
                'Status Geral': report.health.overall,
                'Website': report.health.website.status,
                'APIs': report.health.apis.status,
                'VPN': report.health.vpn.status,
                'Dispositivos': `${report.health.devices.count} online`,
                'Eventos': report.eventLog.length
            });
            
            // Salvar em arquivo para análise
            fs.appendFileSync(
                'health-reports.log',
                JSON.stringify(report, null, 2) + '\n\n'
            );
        }
    } catch (err) {
        console.error('Erro ao gerar relatório de saúde:', err);
    }
}, 3600000); // 1 hora
```

### Cenário 4: Limpeza Automática de IPs Expirados

```javascript
// Executar cleanup automático a cada 5 minutos

ipManager.startAutoCleanup(300000);

// Ou manualmente quando necessário:
app.post('/api/maintenance/cleanup-ips', async (req, res) => {
    const cleaned = ipManager.cleanupExpiredLeases();
    
    res.json({
        status: 'cleanup-complete',
        message: `${cleaned} IPs com lease expirado foram liberados`,
        timestamp: new Date()
    });
});
```

---

## 4. Monitoramento via Dashboard

### 4.1 Acompanhar Status em Tempo Real

```javascript
// health-check-ui.js está fazendo isso automaticamente

// Mas você também pode fazer manualmente:
setInterval(async () => {
    // Fetch health status
    const health = await fetch('/api/health').then(r => r.json());
    
    // Atualizar elemento DOM
    document.getElementById('statusText').textContent = 
        health.overall === 'healthy' ? '✅ Saudável' : 
        health.overall === 'degraded' ? '⚠️ Degradado' : '❌ Offline';
    
    // Atualizar cores baseado em status
    const statusEl = document.getElementById('overallStatus');
    statusEl.style.borderColor = 
        health.overall === 'healthy' ? '#4CAF50' :
        health.overall === 'degraded' ? '#FF9800' : '#f44336';
        
}, 10000); // A cada 10 segundos
```

### 4.2 Alertas Visuais para Problemas

```javascript
// Adicionar notificação quando problema é detectado

healthCheck.on('check-complete', (report) => {
    if (report.overall !== 'healthy') {
        // Mostrar toast notification
        showNotification({
            type: 'warning',
            title: '⚠️ Sistema Degradado',
            message: `Problemas detectados em: ${[
                report.website === 'unhealthy' && 'Website',
                report.vpn === 'unhealthy' && 'VPN',
                report.devices === 'unhealthy' && 'Dispositivos'
            ].filter(Boolean).join(', ')}`,
            duration: 5000
        });
    }
});
```

---

## 5. Debugging e Troubleshooting

### 5.1 Ver Logs de Health Check

```bash
# Terminal
tail -f logs/health-check.log

# Output:
# [2024-11-14T10:30:15.123Z] [website] [success] Website saudável - Uptime: 3600000ms
# [2024-11-14T10:30:20.456Z] [apis] [success] APIs: 6/6 saudáveis
# [2024-11-14T10:30:25.789Z] [vpn] [error] VPN unhealthy: Sem resposta
# [2024-11-14T10:30:35.123Z] [repair] [success] VPN reparada com sucesso!
```

### 5.2 Verificar Estatísticas de IP em Tempo Real

```javascript
// Console do navegador
async function monitorIPs() {
    setInterval(async () => {
        const stats = await fetch('/api/ips/statistics').then(r => r.json());
        console.clear();
        console.table(stats);
    }, 5000);
}

monitorIPs();

// Output (a cada 5 segundos):
// totalAllocated: 15
// totalReleased: 3
// totalDuplicates: 0
// totalConflicts: 0
// activeAllocations: 5
// nextAvailableIP: "10.0.0.8"
// utilizationPercent: 2
```

### 5.3 Simular Problema para Testar Auto-Repair

```javascript
// Em server.js, para teste

// Simular VPN desconectando
setTimeout(() => {
    console.log('[TEST] Simulando queda de VPN...');
    // Matar processo WireGuard
    exec('pkill -f wg-quick', () => {
        console.log('[TEST] VPN simulada como desconectada');
    });
}, 30000);

// Verificar se auto-repair consegue reparar
// Observar health check detectar problema
// E auto-repair tentar restabelecer
```

---

## 6. Recursos Úteis

### API Reference Rápida

```bash
# Health Check
GET /api/health                      # Status geral
GET /api/health/detailed             # Detalhado (owner)
POST /api/health/check               # Forçar check
GET /api/health/components           # Status por componente
GET /api/health/events?limit=50      # Eventos recentes
GET /api/health/repairs              # Histórico de reparos

# IP Manager
POST /api/ips/allocate               # Alocar IP
POST /api/ips/release                # Liberar IP
GET /api/ips/allocations             # Ver alocações
GET /api/ips/device/:deviceId        # IP de um device
GET /api/ips/arp-table               # Tabela ARP
GET /api/ips/statistics              # Estatísticas
GET /api/ips/network-report          # Relatório completo
GET /api/ips/conflicts               # Conflitos detectados
POST /api/ips/cleanup                # Limpar expirados
GET /api/ips/history?limit=100       # Histórico
POST /api/ips/renew/:ip              # Renovar lease
```

---

**Exemplos finalizados!** 🎉

Para mais informações, consulte a documentação completa em `AUTO-CHECKUP-GUIDE.md`.
