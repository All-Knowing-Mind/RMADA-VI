/**
 * IP MANAGER - Gerenciamento de IPs Compartilhados
 * 
 * Gerencia rede privada compartilhada (10.0.0.0/24) para:
 * - Website (Gateway: 10.0.0.1)
 * - Dispositivos LoRa (10.0.0.2 até 10.0.0.254)
 * - VPN Peers (integrado com WireGuard)
 * 
 * Funcionalidades:
 * - Alocação dinâmica de IPs
 * - Tabela ARP para rastreamento
 * - Verificação de IP duplicado
 * - Auto-liberação de IPs expirados
 * - Persistência em SQLite
 */

const EventEmitter = require('events');
const crypto = require('crypto');

class IPManager extends EventEmitter {
    constructor(database, options = {}) {
        super();

        this.db = database;
        this.config = {
            networkPrefix: options.networkPrefix || '10.0.0',
            gatewayIP: options.gatewayIP || '10.0.0.1',
            startIP: options.startIP || 10,
            endIP: options.endIP || 254,
            leaseTime: options.leaseTime || 86400000, // 24 horas
            ...options
        };

        // Cache em memória
        this.allocations = new Map(); // IP -> { deviceId, macAddress, timestamp }
        this.deviceIPs = new Map(); // deviceId -> IP
        this.arpTable = new Map(); // MAC -> { IP, timestamp }

        // Estatísticas
        this.stats = {
            totalAllocated: 0,
            totalReleased: 0,
            totalDuplicates: 0,
            totalConflicts: 0
        };

        this.initializeDatabase();
    }

    // ==================== INITIALIZATION ====================

    initializeDatabase() {
        // Tabela de alocações de IP
        this.db.run(`
            CREATE TABLE IF NOT EXISTS ip_allocations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                ip_address TEXT UNIQUE NOT NULL,
                device_id TEXT NOT NULL,
                mac_address TEXT,
                allocated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                lease_expires_at DATETIME,
                status TEXT DEFAULT 'active',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Tabela ARP
        this.db.run(`
            CREATE TABLE IF NOT EXISTS arp_table (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                mac_address TEXT UNIQUE NOT NULL,
                ip_address TEXT,
                last_seen DATETIME DEFAULT CURRENT_TIMESTAMP,
                verified BOOLEAN DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Tabela de histórico de IPs
        this.db.run(`
            CREATE TABLE IF NOT EXISTS ip_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                ip_address TEXT,
                device_id TEXT,
                action TEXT,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Carregar alocações existentes em memória
        this.loadAllocationsFromDB();

        console.log('[IPManager] Database inicializado');
    }

    loadAllocationsFromDB() {
        try {
            const rows = this.db.prepare(`
                SELECT ip_address, device_id, mac_address, lease_expires_at 
                FROM ip_allocations 
                WHERE status = 'active'
            `).all();

            rows.forEach(row => {
                this.allocations.set(row.ip_address, {
                    deviceId: row.device_id,
                    macAddress: row.mac_address,
                    leaseExpires: new Date(row.lease_expires_at),
                    timestamp: Date.now()
                });

                this.deviceIPs.set(row.device_id, row.ip_address);
            });

            console.log(`[IPManager] Carregadas ${rows.length} alocações do banco`);

        } catch (err) {
            console.error('[IPManager] Erro ao carregar alocações:', err);
        }
    }

    // ==================== IP ALLOCATION ====================

    /**
     * Aloca um IP para um dispositivo
     * @param {string} deviceId - ID único do dispositivo
     * @param {string} macAddress - Endereço MAC do dispositivo
     * @returns {string} IP alocado ou null se falhar
     */
    allocateIP(deviceId, macAddress) {
        try {
            // Verificar se dispositivo já tem IP
            if (this.deviceIPs.has(deviceId)) {
                const existingIP = this.deviceIPs.get(deviceId);
                console.log(`[IPManager] Dispositivo ${deviceId} já tem IP: ${existingIP}`);
                return existingIP;
            }

            // Verificar duplicação de MAC
            if (this.checkMACDuplication(macAddress)) {
                this.stats.totalDuplicates++;
                console.warn(`[IPManager] ⚠️ Potencial duplicação de MAC: ${macAddress}`);
                return null;
            }

            // Encontrar IP disponível
            const availableIP = this.findAvailableIP();

            if (!availableIP) {
                console.error('[IPManager] ❌ Nenhum IP disponível!');
                return null;
            }

            // Salvar alocação
            const leaseExpires = new Date(Date.now() + this.config.leaseTime);

            this.db.prepare(`
                INSERT INTO ip_allocations (ip_address, device_id, mac_address, lease_expires_at)
                VALUES (?, ?, ?, ?)
            `).run(availableIP, deviceId, macAddress, leaseExpires);

            // Atualizar cache
            this.allocations.set(availableIP, {
                deviceId,
                macAddress,
                leaseExpires,
                timestamp: Date.now()
            });

            this.deviceIPs.set(deviceId, availableIP);

            // Registrar no histórico
            this.recordHistory(availableIP, deviceId, 'allocated');

            // Atualizar ARP
            this.updateARPEntry(macAddress, availableIP);

            this.stats.totalAllocated++;

            console.log(`[IPManager] ✅ IP alocado: ${availableIP} para ${deviceId}`);

            this.emit('ip-allocated', { ip: availableIP, deviceId, macAddress });

            return availableIP;

        } catch (err) {
            console.error('[IPManager] Erro ao alocar IP:', err);
            return null;
        }
    }

    /**
     * Libera um IP previamente alocado
     * @param {string} deviceIdOrIP - ID do dispositivo ou IP a liberar
     * @returns {boolean} Sucesso na liberação
     */
    releaseIP(deviceIdOrIP) {
        try {
            let ipToRelease = deviceIdOrIP;

            // Se é um deviceId, encontrar o IP
            if (this.deviceIPs.has(deviceIdOrIP)) {
                ipToRelease = this.deviceIPs.get(deviceIdOrIP);
            }

            if (!this.allocations.has(ipToRelease)) {
                console.warn(`[IPManager] IP não encontrado: ${ipToRelease}`);
                return false;
            }

            const allocation = this.allocations.get(ipToRelease);

            // Marcar como inativo no banco
            this.db.prepare(`
                UPDATE ip_allocations 
                SET status = 'inactive' 
                WHERE ip_address = ?
            `).run(ipToRelease);

            // Remover do cache
            this.allocations.delete(ipToRelease);
            this.deviceIPs.delete(allocation.deviceId);

            // Registrar no histórico
            this.recordHistory(ipToRelease, allocation.deviceId, 'released');

            this.stats.totalReleased++;

            console.log(`[IPManager] 🔓 IP liberado: ${ipToRelease}`);

            this.emit('ip-released', { ip: ipToRelease, deviceId: allocation.deviceId });

            return true;

        } catch (err) {
            console.error('[IPManager] Erro ao liberar IP:', err);
            return false;
        }
    }

    // ==================== IP DISCOVERY ====================

    findAvailableIP() {
        for (let i = this.config.startIP; i <= this.config.endIP; i++) {
            const ip = `${this.config.networkPrefix}.${i}`;

            if (!this.allocations.has(ip)) {
                return ip;
            }
        }

        return null;
    }

    /**
     * Retorna o IP alocado para um dispositivo
     * @param {string} deviceId - ID do dispositivo
     * @returns {string|null} IP alocado ou null
     */
    getDeviceIP(deviceId) {
        return this.deviceIPs.get(deviceId) || null;
    }

    /**
     * Retorna todas as alocações ativas
     * @returns {Array} Array de alocações
     */
    getAllAllocations() {
        const allocations = [];

        this.allocations.forEach((allocation, ip) => {
            allocations.push({
                ip,
                deviceId: allocation.deviceId,
                macAddress: allocation.macAddress,
                allocatedAt: allocation.timestamp,
                leaseExpires: allocation.leaseExpires
            });
        });

        return allocations;
    }

    // ==================== ARP TABLE MANAGEMENT ====================

    updateARPEntry(macAddress, ipAddress) {
        try {
            const existing = this.arpTable.get(macAddress);

            if (existing && existing.IP !== ipAddress) {
                this.stats.totalConflicts++;
                console.warn(`[IPManager] ⚠️ Conflito ARP: MAC ${macAddress} mudou de IP`);
            }

            this.arpTable.set(macAddress, {
                IP: ipAddress,
                timestamp: Date.now(),
                verified: true
            });

            // Salvar em banco
            this.db.prepare(`
                INSERT OR REPLACE INTO arp_table (mac_address, ip_address, verified)
                VALUES (?, ?, 1)
            `).run(macAddress, ipAddress);

        } catch (err) {
            console.error('[IPManager] Erro ao atualizar ARP:', err);
        }
    }

    getARPTable() {
        const entries = [];

        this.arpTable.forEach((entry, mac) => {
            entries.push({
                macAddress: mac,
                ipAddress: entry.IP,
                lastSeen: entry.timestamp,
                verified: entry.verified
            });
        });

        return entries;
    }

    checkMACDuplication(macAddress) {
        // Verificar se MAC já existe com IP diferente
        for (const [_, entry] of this.arpTable) {
            if (entry.MAC === macAddress) {
                return true;
            }
        }

        return false;
    }

    // ==================== LEASE MANAGEMENT ====================

    /**
     * Renova o lease de um IP
     * @param {string} ipAddress - IP a renovar
     * @returns {boolean} Sucesso na renovação
     */
    renewLease(ipAddress) {
        try {
            if (!this.allocations.has(ipAddress)) {
                return false;
            }

            const newExpiry = new Date(Date.now() + this.config.leaseTime);

            this.db.prepare(`
                UPDATE ip_allocations 
                SET lease_expires_at = ? 
                WHERE ip_address = ?
            `).run(newExpiry, ipAddress);

            const allocation = this.allocations.get(ipAddress);
            allocation.leaseExpires = newExpiry;

            console.log(`[IPManager] 🔄 Lease renovado: ${ipAddress} até ${newExpiry}`);

            return true;

        } catch (err) {
            console.error('[IPManager] Erro ao renovar lease:', err);
            return false;
        }
    }

    /**
     * Limpa IPs com lease expirado
     * @returns {number} Número de IPs limpos
     */
    cleanupExpiredLeases() {
        try {
            const now = new Date();
            let cleaned = 0;

            this.allocations.forEach((allocation, ip) => {
                if (allocation.leaseExpires < now) {
                    this.releaseIP(ip);
                    cleaned++;
                }
            });

            if (cleaned > 0) {
                console.log(`[IPManager] 🧹 ${cleaned} leases expirados foram limpos`);
            }

            return cleaned;

        } catch (err) {
            console.error('[IPManager] Erro ao limpar leases:', err);
            return 0;
        }
    }

    // ==================== VERIFICATION ====================

    /**
     * Verifica conectividade com dispositivo em um IP
     * @param {string} ipAddress - IP a verificar
     * @returns {Promise<boolean>} Ping bem-sucedido
     */
    async verifyIPConnectivity(ipAddress) {
        try {
            // Implementação depende da plataforma
            // Para teste, simular sucesso
            return new Promise((resolve) => {
                setTimeout(() => resolve(true), 100);
            });

        } catch (err) {
            console.error('[IPManager] Erro ao verificar conectividade:', err);
            return false;
        }
    }

    /**
     * Verifica se há conflitos de IP
     * @returns {Array} Array de conflitos detectados
     */
    detectIPConflicts() {
        const conflicts = [];
        const ipCounts = new Map();

        this.arpTable.forEach((entry, mac) => {
            const ip = entry.IP;
            ipCounts.set(ip, (ipCounts.get(ip) || 0) + 1);
        });

        ipCounts.forEach((count, ip) => {
            if (count > 1) {
                conflicts.push({ ip, count, message: `IP ${ip} detectado em ${count} MACs diferentes` });
            }
        });

        return conflicts;
    }

    // ==================== STATISTICS & REPORTING ====================

    getStatistics() {
        return {
            ...this.stats,
            activeAllocations: this.allocations.size,
            nextAvailableIP: this.findAvailableIP(),
            utilizationPercent: Math.round((this.allocations.size / (this.config.endIP - this.config.startIP + 1)) * 100)
        };
    }

    getNetworkReport() {
        return {
            timestamp: new Date(),
            network: {
                prefix: this.config.networkPrefix,
                gateway: this.config.gatewayIP,
                range: `${this.config.networkPrefix}.${this.config.startIP} - ${this.config.networkPrefix}.${this.config.endIP}`,
                totalIPs: this.config.endIP - this.config.startIP + 1
            },
            allocations: this.getAllAllocations(),
            arpTable: this.getARPTable(),
            statistics: this.getStatistics(),
            conflicts: this.detectIPConflicts()
        };
    }

    // ==================== HISTORY ====================

    recordHistory(ipAddress, deviceId, action) {
        try {
            this.db.prepare(`
                INSERT INTO ip_history (ip_address, device_id, action)
                VALUES (?, ?, ?)
            `).run(ipAddress, deviceId, action);

        } catch (err) {
            console.error('[IPManager] Erro ao registrar histórico:', err);
        }
    }

    getHistory(limit = 100) {
        try {
            return this.db.prepare(`
                SELECT * FROM ip_history 
                ORDER BY timestamp DESC 
                LIMIT ?
            `).all(limit);

        } catch (err) {
            console.error('[IPManager] Erro ao buscar histórico:', err);
            return [];
        }
    }

    // ==================== CLEANUP ====================

    startAutoCleanup(intervalMs = 300000) { // 5 minutos por padrão
        setInterval(() => {
            this.cleanupExpiredLeases();
        }, intervalMs);

        console.log('[IPManager] Auto-cleanup iniciado a cada ' + intervalMs + 'ms');
    }

    shutdown() {
        console.log('[IPManager] Desligando gerenciador de IP');
        // Liberar todos os IPs
        const deviceIds = Array.from(this.deviceIPs.keys());
        deviceIds.forEach(id => this.releaseIP(id));
    }
}

module.exports = IPManager;
