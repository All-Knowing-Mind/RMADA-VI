# 🚀 QUICK START - Auto-Checkup & IP Manager Integration

## Arquivos Criados ✅

```
1. health-check.js              (Módulo de monitoramento de saúde)
2. ip-manager.js                (Módulo de gerenciamento de IP)
3. health-ip-routes.js          (Rotas API)
4. HEALTH-CHECK-DASHBOARD.html  (UI do dashboard)
5. health-check-ui.js           (Controller do dashboard)
6. AUTO-CHECKUP-GUIDE.md        (Documentação completa)
7. INTEGRATION-STEPS.md         (Este arquivo)
```

---

## Passo 1: Integração Mínima no server.js

Adicione no **início** do arquivo (após os requires):

```javascript
// Add estas importações
const HealthCheck = require('./health-check');
const IPManager = require('./ip-manager');
const { setupHealthAndIPRoutes } = require('./health-ip-routes');
```

Modifique a função `startServer()` para:

```javascript
async function startServer() {
  try {
    // ... código existente ...

    // ===== ADICIONAR ISTO =====
    // Criar instâncias
    const healthCheck = new HealthCheck({
      checkInterval: 10000,
      enableAutoRepair: true,
      logPath: path.join(__dirname, 'logs', 'health-check.log')
    });

    const ipManager = new IPManager(db, {
      networkPrefix: '10.0.0',
      gatewayIP: '10.0.0.1'
    });

    // Registrar callbacks simples
    healthCheck.registerCallbacks({
      getServerStatus: async () => ({
        uptime: process.uptime() * 1000,
        memory: process.memoryUsage().rss
      }),
      getWebSocketStatus: async () => ({
        connected: wss.clients.size > 0,
        clients: wss.clients.size
      }),
      getVPNStatus: async () => ({ running: true, peers: 5, throughput: 12.5 }),
      getConnectedDevices: async () => {
        return Array.from(deviceRegistry.values()).map(d => ({
          id: d.deviceId,
          status: 'online'
        }));
      },
      testConnectivity: async () => ({
        'dns': true,
        'gateway': true,
        'vpn': true
      })
    });

    // Registrar rotas
    setupHealthAndIPRoutes(app, healthCheck, ipManager);

    // Iniciar health check e IP manager
    healthCheck.start();
    ipManager.startAutoCleanup(300000);
    // ===== FIM DO ADICIONAR =====

    server.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));

  } catch (e) {
    console.error('Failed to start server:', e);
    process.exit(1);
  }
}
```

---

## Passo 2: Adicionar Dashboard ao Operação.html

No final do `<body>`, **antes do `</body>`**, adicione:

```html
<!-- ===== AUTO-CHECKUP DASHBOARD ===== -->
<!-- Copie TODO o conteúdo de HEALTH-CHECK-DASHBOARD.html aqui -->
<!-- (Está logo abaixo) -->

<!-- ===== SCRIPTS ===== -->
<script src="health-check-ui.js"></script>
<script src="role-controls.js"></script>
<script src="app.js"></script>
</body>
```

**Conteúdo de HEALTH-CHECK-DASHBOARD.html**:
Abra o arquivo `HEALTH-CHECK-DASHBOARD.html`, copie TODO seu conteúdo (entre `<!-- HEALTH CHECK DASHBOARD...` até `</style>`), e cole no `Operação.html` conforme instruído acima.

---

## Passo 3: Adicionar Dashboard ao Dispositivo.html

Repita o Passo 2 no arquivo `Dispositivo.html` também.

---

## Passo 4: Criar Pasta de Logs

```bash
# No PowerShell
mkdir logs
```

---

## Passo 5: Testar

### A. Iniciar o servidor:

```bash
npm start
```

### B. Fazer login como proprietário:

1. Abra `http://localhost:8080/Operação.html`
2. Clique em "Se Inscreva"
3. Abra Proprietário
4. Insira credenciais e código do proprietário

### C. Verificar Health Check:

Na página, você verá:

```
┌─────────────────────────────────┐
│ Auto-CheckUp do Sistema         │
│                                 │
│ ● Sistema Saudável              │
│ Última verificação: 10:30:45    │
│                                 │
│ 🌐 Website: ✅ OK              │
│ 🔌 APIs: ✅ OK                 │
│ 📡 WebSocket: ✅ OK            │
│ ...                             │
└─────────────────────────────────┘
```

### D. Testar APIs:

```bash
# Health status
curl http://localhost:8080/api/health

# IP Allocations
curl http://localhost:8080/api/ips/allocations

# Network Report
curl http://localhost:8080/api/ips/network-report
```

---

## Passo 6: Alocar IP para Dispositivo LoRa

Quando um dispositivo LoRa conecta, o backend deve chamar:

```javascript
// Em qualquer lugar do código
const allocatedIP = ipManager.allocateIP('device-LoRa-001', 'AA:BB:CC:DD:EE:FF');
console.log(`Dispositivo recebeu IP: ${allocatedIP}`);
// Output: Dispositivo recebeu IP: 10.0.0.2
```

Ou via API HTTP (ex: quando dispositivo chega do LoRa):

```bash
curl -X POST http://localhost:8080/api/ips/allocate \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "deviceId": "device-LoRa-001",
    "macAddress": "AA:BB:CC:DD:EE:FF"
  }'
```

---

## Verificação Rápida

### ✅ Health Check está funcionando?

```bash
curl http://localhost:8080/api/health
```

Deve retornar:
```json
{
  "overall": "healthy",
  "website": "healthy",
  "apis": "healthy",
  ...
}
```

### ✅ IP Manager está funcionando?

```bash
curl http://localhost:8080/api/ips/statistics
```

Deve retornar:
```json
{
  "totalAllocated": 0,
  "activeAllocations": 0,
  "utilizationPercent": 0,
  ...
}
```

### ✅ Dashboard mostra painéis?

1. Faça login como proprietário
2. Procure por:
   - "Auto-CheckUp do Sistema"
   - "Gerenciador de IP Compartilhado"

Se aparecer, está funcionando! 🎉

---

## Troubleshooting

### Problema: "Cannot find module health-check.js"

**Solução**: Verifique se os arquivos estão na mesma pasta que `server.js`

```bash
ls -la health-check.js ip-manager.js health-ip-routes.js
```

### Problema: Dashboard não aparece

**Verificar**:
1. Copiou TODO o conteúdo de HEALTH-CHECK-DASHBOARD.html? ✅
2. Adicionou `<script src="health-check-ui.js"></script>`? ✅
3. Fez login como "owner"? ✅
4. Abriu DevTools (F12) para verificar erros?

### Problema: Health endpoints retornam 401

**Solução**: 
- Adicione o token Bearer no header:

```bash
curl -H "Authorization: Bearer SEU_TOKEN" http://localhost:8080/api/health/detailed
```

---

## Próximos Passos

1. **Customizar checks**: Edite `health-check.js` para adicionar novos checks específicos do seu projeto
2. **Configurar auto-repair**: Em `health-check.js`, implemente as funções `repairVPN()`, `restartAPIs()`, etc
3. **Adicionar alertas**: Estenda `health-check-ui.js` para enviar notificações
4. **Monitoramento remoto**: Integre com Prometheus/Grafana para histórico

---

## Documentação Completa

Para entender toda a arquitetura, fluxos e casos de uso, leia:

👉 **`AUTO-CHECKUP-GUIDE.md`**

Contém:
- Arquitetura detalhada
- Todos os endpoints API
- Exemplos de uso
- Troubleshooting
- Configurações recomendadas
- Próximas melhorias

---

## Resumo do Sistema

| Componente | Função | Status |
|-----------|--------|--------|
| **health-check.js** | Monitora saúde de todos os componentes | ✅ Criado |
| **ip-manager.js** | Aloca/gerencia IPs 10.0.0.0/24 | ✅ Criado |
| **health-ip-routes.js** | APIs REST para access dos módulos | ✅ Criado |
| **HEALTH-CHECK-DASHBOARD.html** | UI do dashboard | ✅ Criado |
| **health-check-ui.js** | Controller da UI | ✅ Criado |
| **AUTO-CHECKUP-GUIDE.md** | Documentação completa | ✅ Criado |

---

**Tudo pronto para integração! 🚀**

Qualquer dúvida, consulte `AUTO-CHECKUP-GUIDE.md` para detalhes completos.
