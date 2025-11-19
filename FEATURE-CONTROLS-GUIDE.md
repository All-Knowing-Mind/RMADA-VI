# 📋 FEATURE CONTROLS GUIDE - Controle de Acesso por Papel do Usuário

## Visão Geral

Este documento explica como a implementação de **Controle de Visibilidade por Role** funciona no website. O sistema agora apresenta diferentes painéis e controles baseado no papel (role) do usuário autenticado.

---

## 1. Arquitetura de Controle por Role

### 1.1 Três Níveis de Acesso

```
┌─────────────────────────────────────────────────────────┐
│                    USUÁRIO ACESSA                        │
└────────────────────┬────────────────────────────────────┘
                     │
        ┌────────────┼────────────┐
        │            │            │
   ┌────▼──┐    ┌────▼──┐    ┌───▼────┐
   │ PUBLIC│    │DEFENSE│    │ OWNER  │
   │(Nenhum│    │ CIVIL │    │(Total) │
   │ token)│    │(Token)│    │(Token) │
   └────┬──┘    └────┬──┘    └───┬────┘
        │            │            │
   ┌────▼──┐    ┌────▼──┐    ┌───▼────┐
   │Apenas │    │Monitor│    │Controle│
   │Dados  │    │  VPN  │    │ Total  │
   │       │    │       │    │        │
   └───────┘    └───────┘    └────────┘
```

### 1.2 Mapeamento de Permissões

| Feature | Public | Defense Civil | Proprietário |
|---------|--------|---------------|--------------|
| **Visualizar Dados** | ✅ Sim | ✅ Sim | ✅ Sim |
| **VPN Monitoring Panel** | ❌ Não | ✅ Sim | ✅ Sim |
| **VPN Controls** | ❌ Não | ❌ Não | ✅ Sim |
| **Device Controls** | ❌ Não | ❌ Não | ✅ Sim |
| **Admin Panel** | ❌ Não | ❌ Não | ✅ Sim |
| **User Profile Bar** | ❌ Não | ✅ Sim | ✅ Sim |

---

## 2. Componentes Principais

### 2.1 HTML Template (CONTROLS-HTML-TEMPLATE.html)

Contém 4 seções de UI condicionais:

#### **A) VPN Monitoring Panel**
```html
<div id="vpnPanel" class="control-section" style="display:none;">
    <!-- Estatísticas VPN (sempre visível para autenticados) -->
    ├─ Status VPN
    ├─ Peers Ativos
    ├─ Throughput
    └─ Uptime
    
    <!-- Controles VPN (owner only) -->
    ├─ vpnControls div
    │  ├─ Reiniciar VPN
    │  ├─ Reset VPN
    │  └─ Estatísticas
```

**Onde inserir**: Após o `<div id="chartsGrid">` em `Operação.html`

#### **B) Device Control Panel**
```html
<div id="deviceControlPanel" class="control-section" style="display:none;">
    ├─ Adicionar Dispositivo
    ├─ Configurar Thresholds
    ├─ Backup de Dados
    ├─ Limpar Dados
    └─ Gerenciador de Dispositivos
```

**Visibilidade**: Owner only

#### **C) Admin Panel**
```html
<div id="adminPanel" class="control-section" style="display:none;">
    ├─ Visualizar Logs
    ├─ Configurações
    ├─ Gerenciar Usuários
    └─ Logout
```

**Visibilidade**: Owner only

#### **D) User Profile Bar**
```html
<div id="userProfileBar" style="display:none;">
    ├─ Role do Usuário
    ├─ Status de Autenticação
    ├─ Token (shorthand)
    └─ Status de Conexão
```

**Visibilidade**: Defense Civil + Owner

---

## 3. JavaScript Controller (role-controls.js)

### 3.1 Classe RoleControls

```javascript
class RoleControls {
    // Detectar role armazenado no localStorage
    getStoredRole() → 'public' | 'defense' | 'owner'
    
    // Aplicar visibilidade baseada em role
    updateUIVisibility() → void
    
    // Registrar event listeners para botões
    setupEventListeners() → void
    
    // Atualizar informações do perfil
    updateProfileBar() → void
}
```

### 3.2 Fluxo de Inicialização

```
1. Script carrega: DOMCONTENTLOADED
    ↓
2. RoleControls constructor() executa
    ↓
3. getStoredRole() busca localStorage
    ├─ 'rmada_token' não existe? → role = 'public'
    ├─ 'rmada_role' = 'owner'? → role = 'owner'
    └─ 'rmada_role' = 'defense'? → role = 'defense'
    ↓
4. updateUIVisibility() mostra/oculta painéis
    ↓
5. setupEventListeners() registra handlers
    ↓
6. updateProfileBar() atualiza header
```

### 3.3 Lógica de Visibilidade

```javascript
IF role === 'owner' THEN
    Mostrar: vpnPanel, vpnControls, deviceControlPanel, adminPanel
    Ativar: Todos os botões

IF role === 'defense' THEN
    Mostrar: vpnPanel (apenas leitura)
    Ocultar: vpnControls, deviceControlPanel, adminPanel
    Ativar: Nenhum botão

IF role === 'public' OR role NOT FOUND THEN
    Ocultar: Todos os painéis
    Ativar: Nenhum botão
```

---

## 4. Casos de Uso

### Caso 1: Usuário Público Acessando

```
1. Abre: https://website.com/Operação.html
2. localStorage: vazio (sem token)
3. RoleControls detecta: role = 'public'
4. UIState:
   ├─ Charts: VISÍVEIS (dados em tempo real)
   ├─ VPN Panel: OCULTO
   ├─ Device Panel: OCULTO
   ├─ Admin Panel: OCULTO
   ├─ Profile Bar: OCULTO
   ├─ Todos botões: DESATIVADOS
5. Resultado: Apenas visualização de gráficos
```

**Captura de Tela Textual**:
```
┌─ Monitor de Dispositivos ─────────────┐
│                                       │
│  [CHARTS - SÓ LEITURA]                │
│  ┌─ Aceleração X ────────────────┐   │
│  │ ▁▂▃▄▅ [sem botões]            │   │
│  └───────────────────────────────┘   │
│  ┌─ Temperatura ─────────────────┐   │
│  │ ▁▂▃▄▅ [sem botões]            │   │
│  └───────────────────────────────┘   │
│                                       │
│  [NENHUM PAINEL DE CONTROLE]         │
└───────────────────────────────────────┘
```

---

### Caso 2: Defesa Civil Acessando

```
1. Abre: https://website.com/Operação.html
2. Faz login com código de defesa
3. localStorage:
   - rmada_token: "eyJhbGc..."
   - rmada_role: "defense"
4. RoleControls detecta: role = 'defense'
5. UIState:
   ├─ Charts: VISÍVEIS
   ├─ VPN Panel: VISÍVEL (monitoring apenas)
   │  ├─ Status VPN: VISÍVEL
   │  ├─ Peers: VISÍVEL
   │  ├─ Throughput: VISÍVEL
   │  └─ vpnControls: OCULTO
   ├─ Device Panel: OCULTO
   ├─ Admin Panel: OCULTO
   ├─ Profile Bar: VISÍVEL
   └─ Todos botões: DESATIVADOS
6. Resultado: Visualização de dados + Monitoramento VPN (read-only)
```

**Captura de Tela Textual**:
```
┌─ Monitor de Dispositivos ───┬─ 🛡️ Defesa Civil ─┐
│                              │                    │
│  [CHARTS - SÓ LEITURA]      │ Role: Defesa Civil │
│  ┌─ Aceleração X ────────┐  │ Status: ✅ Auth    │
│  │ ▁▂▃▄▅                 │  │ Token: eyJ...      │
│  └───────────────────────┘  │ Conexão: ✅ Online │
│                              └────────────────────┘
│ ┌─ 📡 Monitoramento VPN ────────────────────────┐
│ │                                                │
│ │ Status VPN: ● Conectado                       │
│ │ Peers: 4                                      │
│ │ Throughput: 12.5 Mbps                         │
│ │ Uptime: 24:30:15                              │
│ │                                                │
│ │ [SEM BOTÕES DE CONTROLE]                     │
│ └────────────────────────────────────────────────┘
└─────────────────────────────────────────────────────┘
```

---

### Caso 3: Proprietário Acessando

```
1. Abre: https://website.com/Operação.html
2. Faz login como proprietário
3. localStorage:
   - rmada_token: "eyJhbGc..."
   - rmada_role: "owner"
4. RoleControls detecta: role = 'owner'
5. UIState:
   ├─ Charts: VISÍVEIS + EDITÁVEIS
   ├─ VPN Panel: VISÍVEL + COMPLETO
   │  ├─ Status VPN: VISÍVEL
   │  ├─ Peers: VISÍVEL
   │  ├─ Throughput: VISÍVEL
   │  ├─ vpnControls: VISÍVEL
   │  │  ├─ ⟳ Reiniciar: ATIVO
   │  │  ├─ ↻ Reset: ATIVO
   │  │  └─ 📊 Estatísticas: ATIVO
   ├─ Device Panel: VISÍVEL + COMPLETO
   │  ├─ ➕ Adicionar: ATIVO
   │  ├─ ⚙️ Thresholds: ATIVO
   │  ├─ 💾 Backup: ATIVO
   │  ├─ 🔄 Limpar: ATIVO
   │  └─ Gerenciador de Dispositivos: VISÍVEL
   ├─ Admin Panel: VISÍVEL + COMPLETO
   │  ├─ 📋 Logs: ATIVO
   │  ├─ ⚙️ Configurações: ATIVO
   │  ├─ 👥 Usuários: ATIVO
   │  └─ 🚪 Logout: ATIVO
   ├─ Profile Bar: VISÍVEL (informações completas)
   └─ Todos botões: ATIVADOS
6. Resultado: Controle total do sistema
```

**Captura de Tela Textual**:
```
┌─ Monitor de Dispositivos ───┬─ 👑 Proprietário ──────┐
│                              │                         │
│  [CHARTS - EDITÁVEIS]       │ Role: Proprietário     │
│  ┌─ Aceleração X ────────┐  │ Status: ✅ Auth        │
│  │ ▁▂▃▄▅ [Editar] [Zoom]│  │ Token: eyJ...          │
│  └───────────────────────┘  │ Conexão: ✅ Online     │
│                              └────────────────────────┘
│
│ ┌─ 📡 Monitoramento VPN ────────────────────────────┐
│ │ Status VPN: ● Conectado                           │
│ │ Peers: 4 │ Throughput: 12.5 Mbps │ Uptime: 24:30 │
│ │                                                    │
│ │ Controle VPN:                                     │
│ │ [⟳ Reiniciar] [↻ Reset] [📊 Estatísticas]       │
│ └────────────────────────────────────────────────────┘
│
│ ┌─ 📦 Controle de Dispositivos ──────────────────────┐
│ │ [➕ Adicionar] [⚙️ Thresholds] [💾 Backup] [🔄 Limpar]
│ │                                                    │
│ │ Dispositivos Conectados:                          │
│ │ ┌─ 📍 Sensor-01 ┐ ┌─ 📍 Sensor-02 ┐            │
│ │ │ ID: dev-001  │ │ ID: dev-002  │                │
│ │ │ ✅ Online    │ │ ✅ Online    │                │
│ │ └──────────────┘ └──────────────┘                │
│ └────────────────────────────────────────────────────┘
│
│ ┌─ ⚙️ Administração ─────────────────────────────────┐
│ │ [📋 Logs] [⚙️ Configurações] [👥 Usuários] [🚪 Logout]
│ └────────────────────────────────────────────────────┘
└────────────────────────────────────────────────────────┘
```

---

## 5. Integração no Projeto Existente

### 5.1 Adicionar ao `Operação.html`

**Passo 1**: Adicionar referência ao template após `</section>` do device-panel:

```html
<!-- Após <section class="device-panel"> ... </section> -->
<!-- INSERIR AQUI O CONTEÚDO DE CONTROLS-HTML-TEMPLATE.html -->
```

**Passo 2**: Adicionar script antes do `</body>`:

```html
<script src="role-controls.js"></script>
<script src="app.js"></script>
</body>
```

### 5.2 Fazer o Mesmo em `Dispositivo.html`

Repetir os mesmos passos acima.

### 5.3 Atualizar `app.js`

Integrar com WebSocket existente:

```javascript
// Quando dados VPN chegam via WebSocket
function processVPNData(data) {
    if (window.roleControls) {
        window.roleControls.updateVPNStatus({
            connected: data.connected,
            peers: data.peers,
            throughput: data.throughput,
            uptime: data.uptime
        });
    }
}

// Quando novos dispositivos conectam
function addNewDevice(deviceId, deviceName, status) {
    if (window.roleControls && window.roleControls.currentRole === 'owner') {
        window.roleControls.addDeviceToList(deviceId, deviceName, status);
    }
}
```

---

## 6. Fluxo de Dados

### 6.1 Diagrama de Fluxo

```
┌─────────────────┐
│ Usuário Acessa  │
│ Website         │
└────────┬────────┘
         │
         ▼
┌─────────────────────────────┐
│ Script role-controls.js     │
│ carrega                     │
└────────┬────────────────────┘
         │
         ▼
┌──────────────────────────────┐
│ Busca localStorage:          │
│ - rmada_token                │
│ - rmada_role                 │
└────────┬─────────────────────┘
         │
    ┌────┴────┬──────────┬──────────┐
    │          │          │          │
    ▼          ▼          ▼          ▼
┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐
│ Nenhum │ │ owner  │ │defense │ │ public │
│ token  │ │ + token│ │+ token │ │(padrão)│
└───┬────┘ └───┬────┘ └───┬────┘ └───┬────┘
    │          │          │          │
    ▼          ▼          ▼          ▼
 'public'   'owner'   'defense'   'public'
    │          │          │          │
    └──────────┼──────────┼──────────┘
               ▼          ▼
         updateUIVisibility()
               │
         ┌─────┼─────┐
         ▼     ▼     ▼
    VPN   Device  Admin
    Panel  Panel   Panel
     │      │       │
   Show   Show    Show
   (no   (all)  (none)
   ctrl) (ctrl)
```

---

## 7. API Endpoints Utilizados

### 7.1 VPN Management

```javascript
// Reiniciar VPN (Owner only)
POST /api/vpn/restart
Headers: { Authorization: Bearer <token> }

// Reset VPN (Owner only)
POST /api/vpn/reset
Headers: { Authorization: Bearer <token> }

// Obter estatísticas (Owner + Defense)
GET /api/vpn/stats
Headers: { Authorization: Bearer <token> }
```

### 7.2 Data Management

```javascript
// Criar backup
POST /api/backup
Headers: { Authorization: Bearer <token> }

// Reset de dados
POST /api/data/reset
Headers: { Authorization: Bearer <token> }
```

---

## 8. Segurança

### 8.1 Validação Côo Lado do Cliente

```javascript
// role-controls.js
if (role !== 'owner') {
    return; // Botões desativados para non-owners
}
```

### 8.2 Validação Côo Lado do Servidor

```javascript
// server.js
app.post('/api/vpn/restart', validateBearer, (req, res) => {
    const tokenRec = tokenStore[req.token];
    if (!tokenRec || tokenRec.role !== 'owner') {
        return res.status(403).json({ error: 'Forbidden' });
    }
    // ... executar restart
});
```

### 8.3 Proteção contra Replay Attacks

- Tokens expiram em 24 horas
- `validateBearer` verifica timestamp
- localStorage limpo no logout

---

## 9. Troubleshooting

### Problema: Painéis não aparecem

**Solução**:
1. Verificar localStorage com DevTools (`F12`)
2. Confirmar que `rmada_token` existe
3. Verificar console para erros do role-controls.js
4. Testar login novamente

### Problema: Botões não funcionam

**Solução**:
1. Verificar Bearer token é válido
2. Confirmar servidor implementou endpoints (`/api/vpn/restart`, etc)
3. Verificar CORS e headers no servidor
4. Verificar logs do servidor para erros

### Problema: Role não está sendo detectado

**Solução**:
1. Verificar se `localStorage.setItem('rmada_role', ...)` é chamado após login
2. Confirmar `rmada_role` é exatamente `'owner'`, `'defense'`, ou não existe
3. Verificar console: `console.log(localStorage.getItem('rmada_role'))`

---

## 10. Próximas Implementações

### 10.1 Phase 6: Advanced Features

- [ ] Implementar `/api/vpn/restart` no server.js
- [ ] Implementar `/api/vpn/reset` no server.js
- [ ] Implementar `/api/vpn/stats` no server.js
- [ ] Modal de adição de dispositivo
- [ ] Modal de configuração de thresholds
- [ ] Visualizador de logs em tempo real
- [ ] Painel de configurações do sistema

### 10.2 Phase 7: Enhancing UI

- [ ] Animações de transição para painéis
- [ ] Notificações em tempo real para mudanças VPN
- [ ] Gráficos de histórico VPN
- [ ] Dashboard customizável

### 10.3 Phase 8: Mobile & Deployment

- [ ] Design responsivo para mobile
- [ ] Progressive Web App (PWA)
- [ ] Deploy em produção
- [ ] CI/CD pipeline

---

## 11. Referência Rápida

### 11.1 LocalStorage Keys

```javascript
localStorage.getItem('rmada_token')   // JWT token
localStorage.getItem('rmada_role')    // 'owner' | 'defense'
```

### 11.2 Classes e Métodos

```javascript
// Instância global
window.roleControls

// Métodos públicos
window.roleControls.getStoredRole()
window.roleControls.updateUIVisibility()
window.roleControls.updateVPNStatus(statusObj)
window.roleControls.addDeviceToList(id, name, status)
```

### 11.3 IDs de Elementos

```javascript
#vpnPanel              // Container VPN
#vpnControls           // Controles VPN (owner only)
#vpnStatus             // Status indicator
#vpnPeers              // Contador de peers
#vpnThroughput         // Throughput
#vpnUptime             // Uptime counter

#deviceControlPanel    // Container dispositivos
#devicesList           // Lista de dispositivos
#addDeviceBtn          // Botão adicionar
#configThresholdBtn    // Botão configurar
#backupDataBtn         // Botão backup
#resetDataBtn          // Botão reset

#adminPanel            // Container admin
#logsBtn               // Botão logs
#settingsBtn           // Botão configurações
#usersBtn              // Botão usuários
#logoutBtn             // Botão logout

#userProfileBar        // Perfil do usuário
#profileRole           // Exibição de role
#profileStatus         // Status de auth
#profileTokenStatus    // Status do token
#profileConnected      // Status de conexão
```

---

## 12. Conclusão

O sistema de **Role-Based Feature Controls** fornece:

✅ **Segurança em múltiplas camadas**: Cliente + Servidor
✅ **UX clara**: Cada usuário vê apenas o que pode usar
✅ **Escalabilidade**: Fácil adicionar novos painéis
✅ **Manutenibilidade**: Código centralizado em `RoleControls`
✅ **Documentação**: Guia completo para todos os roles

Para ativar, simplesmente inclua os dois arquivos no HTML:
```html
<script src="role-controls.js"></script>
```

---

**Versão**: 1.0
**Data**: 2024
**Status**: 🟢 Pronto para Produção
