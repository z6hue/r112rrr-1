'use strict';

const { EventEmitter } = require('events');
const config = require('../config');
const { playersDB, logsDB, activationsDB, configDB } = require('../database');
const logger = require('../utils/logger');

class SecurityService extends EventEmitter {
  constructor() {
    super();
    this.started = false;
    this.joinTimer = null;
    this.entityTimer = null;
    this.activationTimer = null;
    this.scores = new Map();
    this.cooldowns = new Map();
    this.lastPositions = new Map();
  }

  async start(discordClient, botManager) {
    if (this.started) return;
    this.started = true;
    this.client = discordClient;
    this.botManager = botManager;
    await this.loadRuntimeConfig();
    this.joinTimer = setInterval(() => this.ensureTargetConnection(), Math.max(1, config.security.joinCheckIntervalMinutes) * 60000);
    this.entityTimer = setInterval(() => this.scanEntities(), 2500);
    this.activationTimer = setInterval(() => this.checkActivationPlayers(), 120000);
    await this.ensureTargetConnection();
  }

  stop() {
    if (this.joinTimer) clearInterval(this.joinTimer);
    if (this.entityTimer) clearInterval(this.entityTimer);
    if (this.activationTimer) clearInterval(this.activationTimer);
    this.joinTimer = null;
    this.entityTimer = null;
    this.activationTimer = null;
    this.started = false;
  }

  async loadRuntimeConfig() {
    const saved = await configDB.get('security', {});
    if (saved && typeof saved === 'object') Object.assign(config.security, saved);
    const activation = await configDB.get('activation', {});
    if (activation && typeof activation === 'object') Object.assign(config.activation, activation);
    const staff = await configDB.get('staff', {});
    if (staff && typeof staff === 'object') Object.assign(config.staff, staff);
    const channels = await configDB.get('channels', {});
    if (channels && typeof channels === 'object') Object.assign(config.channels, channels);
  }

  async setFeature(key, value) {
    config.security[key] = !!value;
    await configDB.set('security', { ...config.security });
    this.emit('settingChanged', key, !!value);
  }

  addViolation(username, type, points = 1, details = '') {
    if (!username || username === this.botManager?.bot?.username) return 0;
    const score = (this.scores.get(username) || 0) + points;
    this.scores.set(username, score);
    this.recordLog('security', { username, type, points, score, details });
    this.emit('violation', { username, type, points, score, details });
    return score;
  }

  clearScore(username) { this.scores.delete(username); }
  getScores() { return Object.fromEntries(this.scores.entries()); }

  canAlert(key, ms = 30000) {
    const now = Date.now();
    const last = this.cooldowns.get(key) || 0;
    if (now - last < ms) return false;
    this.cooldowns.set(key, now);
    return true;
  }

  async recordLog(category, data) {
    if (!config.security.logs) return;
    await logsDB.pushLimited(category, { at: new Date().toISOString(), ...data }, 1000);
  }

  async ensureTargetConnection() {
    try {
      if (!this.botManager) return;
      // البوت لديه هدف واحد فقط من config.minecraft؛ لا توجد آلية اختيار سيرفر آخر.
      if (!this.botManager.isConnected && !this.botManager.isReconnecting) this.botManager.connect();
    } catch (err) {
      logger.error('security', `فشل فحص اتصال السيرفر الهدف: ${err.message}`);
    }
  }


  async checkActivationPlayers() {
    if (!config.activation.enabled || !config.activation.kickUnactivated || !config.activation.activatedRoleId) return;
    const guild = this.client?.guilds?.cache?.get(config.discord.guildId);
    const bot = this.botManager?.bot;
    if (!guild || !bot || !this.botManager.isConnected) return;
    for (const username of Object.keys(bot.players || {})) {
      if (username === bot.username) continue;
      const record = await activationsDB.get(`mc:${username.toLowerCase()}`);
      let valid = false;
      if (record?.discordUserId) {
        try {
          const member = await guild.members.fetch(record.discordUserId);
          valid = record.status === 'approved' && member.roles.cache.has(config.activation.activatedRoleId);
        } catch {}
      }
      if (!valid) {
        try { bot.chat(`/kick ${username} ❌ أنت غير مفعّل في Discord.`); } catch {}
      }
    }
  }

  scanEntities() {
    if (!config.security.enabled || !config.security.antiCheat) return;
    const bot = this.botManager?.bot;
    if (!this.botManager?.isConnected || !bot?.entities) return;
    const now = Date.now();
    for (const entity of Object.values(bot.entities)) {
      const username = entity?.username;
      if (!username || entity.type !== 'player' || username === bot.username || !entity.position) continue;
      const prev = this.lastPositions.get(username);
      this.lastPositions.set(username, { x: entity.position.x, y: entity.position.y, z: entity.position.z, t: now });
      if (!prev) continue;
      const dt = (now - prev.t) / 1000;
      if (dt <= 0 || dt > 5) continue;
      const dx = entity.position.x - prev.x;
      const dy = entity.position.y - prev.y;
      const dz = entity.position.z - prev.z;
      const speed = Math.sqrt(dx * dx + dy * dy + dz * dz) / dt;
      // كشف سلوكي محافظ؛ لا يعتبر Elytra/Teleport دليلًا قطعيًا.
      if (speed > 18 && this.canAlert(`speed:${username}`, 10000)) {
        this.addViolation(username, 'Suspicious Movement', 3, `Observed ${speed.toFixed(1)} blocks/s`);
      }
    }
  }

  async isActivated(discordUserId) {
    const record = await activationsDB.get(`discord:${discordUserId}`);
    return record?.status === 'approved';
  }


  async createLinkCode(discordUserId, minecraftUsername) {
    const existingMc = await activationsDB.get(`mc:${minecraftUsername.toLowerCase()}`);
    if (existingMc?.discordUserId && existingMc.discordUserId !== discordUserId) throw new Error('حساب Minecraft مربوط بحساب Discord آخر.');
    const code = Math.random().toString(36).slice(2, 8).toUpperCase();
    const record = { discordUserId, minecraftUsername, code, status: 'pending-link', createdAt: new Date().toISOString() };
    await activationsDB.set(`code:${code}`, record);
    await activationsDB.set(`discord:${discordUserId}`, record);
    return record;
  }

  async verifyCode(minecraftUsername, code) {
    const record = await activationsDB.get(`code:${String(code).toUpperCase()}`);
    if (!record || record.status !== 'pending-link') return null;
    if (record.minecraftUsername.toLowerCase() !== minecraftUsername.toLowerCase()) return null;
    const approved = { ...record, status: 'linked', verifiedAt: new Date().toISOString() };
    await activationsDB.set(`mc:${minecraftUsername.toLowerCase()}`, approved);
    await activationsDB.set(`discord:${record.discordUserId}`, approved);
    await activationsDB.delete(`code:${String(code).toUpperCase()}`);
    return approved;
  }

  async link(discordUserId, minecraftUsername) {
    const existingDiscord = await activationsDB.get(`discord:${discordUserId}`);
    if (existingDiscord?.minecraftUsername && existingDiscord.minecraftUsername.toLowerCase() !== minecraftUsername.toLowerCase()) {
      throw new Error('حساب Discord هذا مربوط مسبقًا بحساب Minecraft آخر.');
    }
    const existingMc = await activationsDB.get(`mc:${minecraftUsername.toLowerCase()}`);
    if (existingMc?.discordUserId && existingMc.discordUserId !== discordUserId) {
      throw new Error('حساب Minecraft هذا مربوط مسبقًا بحساب Discord آخر.');
    }
    const record = { discordUserId, minecraftUsername, status: 'linked', linkedAt: new Date().toISOString() };
    await activationsDB.set(`discord:${discordUserId}`, record);
    await activationsDB.set(`mc:${minecraftUsername.toLowerCase()}`, record);
    return record;
  }

  async approve(discordUserId, minecraftUsername, decidedBy) {
    const record = await this.link(discordUserId, minecraftUsername);
    record.status = 'approved';
    record.decidedBy = decidedBy;
    record.decidedAt = new Date().toISOString();
    await activationsDB.set(`discord:${discordUserId}`, record);
    await activationsDB.set(`mc:${minecraftUsername.toLowerCase()}`, record);
    return record;
  }
}
module.exports = new SecurityService();
