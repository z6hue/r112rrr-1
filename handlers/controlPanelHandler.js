'use strict';

const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');
const config = require('../config');
const botManager = require('../minecraft/BotManager');
const actions = require('../minecraft/actions');
const { getEffectiveServerStatus: getEffectiveServerStatusRaw } = require('../services/statusService');
const { isAdmin } = require('../utils/permissions');
const logger = require('../utils/logger');
const { formatDuration } = require('../utils/helpers');
const securityService = require('../services/securityService');
const adminService = require('../services/adminService');
const { configDB } = require('../database');

const getServerStatus = () => getEffectiveServerStatusRaw(botManager, actions);

/* ==================== اللوحة الرئيسية ==================== */

function buildMainPanelEmbed() {
  return new EmbedBuilder()
    .setTitle(`🎮 لوحة تحكم البوت — ${config.serverName}`)
    .setColor(0x2ecc71)
    .setDescription(
      'تحكّم بالبوت داخل السيرفر مباشرة من Discord، بدون كتابة أي أمر.\n' +
        'الأزرار التي تحتاج بيانات (اسم لاعب، إحداثيات) ستفتح لك نافذة إدخال صغيرة.'
    )
    .addFields(
      { name: '📡 معلومات', value: 'تحديث • اللاعبون • معلومات السيرفر • الإحداثيات • إعادة الاتصال', inline: false },
      { name: '🏃 حركة وسلوك', value: 'قفز • نم • استيقظ • إيقاف الاتباع • الطقس', inline: false },
      { name: '🎯 تفاعل وإدارة', value: 'اتبع • اذهب • اسحب • اطرد • احظر (الإدارة فقط)', inline: false },
      { name: '🔐 التفعيل (للجميع)', value: 'طلب تفعيل • ربط حسابي', inline: false }
    )
    .setFooter({ text: 'Iraq Babylon Minecraft Bot' })
    .setTimestamp();
}

function buildMainPanelRows() {
  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('panel_refresh').setLabel('تحديث').setEmoji('🔄').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('panel_players').setLabel('اللاعبون').setEmoji('👥').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('panel_serverinfo').setLabel('معلومات السيرفر').setEmoji('📈').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('panel_coords').setLabel('الإحداثيات').setEmoji('📍').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('panel_reconnect').setLabel('إعادة الاتصال').setEmoji('🔄').setStyle(ButtonStyle.Danger)
  );

  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('panel_jump').setLabel('اقفز').setEmoji('🦘').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('panel_sleep').setLabel('نم').setEmoji('😴').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('panel_wake').setLabel('استيقظ').setEmoji('☀️').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('panel_stopfollow').setLabel('إيقاف الاتباع').setEmoji('⏹️').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('panel_weather').setLabel('الطقس').setEmoji('🌦️').setStyle(ButtonStyle.Primary)
  );

  const row3 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('panel_follow').setLabel('اتبع').setEmoji('🎯').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('panel_goto').setLabel('اذهب').setEmoji('🚶').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('panel_pull').setLabel('اسحب').setEmoji('🪝').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('panel_kick').setLabel('اطرد').setEmoji('👢').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('panel_ban').setLabel('احظر').setEmoji('🔨').setStyle(ButtonStyle.Danger)
  );

  const row4 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('security_panel').setLabel('الحماية').setEmoji('🛡️').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('staff_panel').setLabel('الإدارة').setEmoji('👑').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('activation_panel').setLabel('التفعيل').setEmoji('🔐').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('settings_panel').setLabel('الإعدادات').setEmoji('⚙️').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('panic_mode').setLabel('وضع الطوارئ').setEmoji('🚨').setStyle(ButtonStyle.Danger)
  );

  // صف عام لأي عضو (وليس الأدمن فقط): طلب تفعيل عبر ثريد مراجعة، أو ربط الحساب ذاتيًا
  // عبر رمز تحقق يُكتب داخل شات Minecraft. بدون هذا الصف لا توجد أي طريقة للأعضاء
  // العاديين للوصول لنظام التفعيل من الواجهة.
  const row5 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('panel_activation_request').setLabel('طلب تفعيل').setEmoji('📝').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('activation_link').setLabel('ربط حسابي').setEmoji('🔗').setStyle(ButtonStyle.Primary)
  );

  return [row1, row2, row3, row4, row5];
}

/* ==================== لوحات النظام الجديدة ==================== */
function buildSecurityPanel() {
  const names = [
    ['enabled','الحماية العامة'], ['antiCheat','Anti-Cheat'], ['antiXray','Anti-Xray'], ['antiGrief','Anti-Grief'],
    ['antiSpam','Anti-Spam'], ['antiFlood','Anti-Flood'], ['antiBot','Anti-Bot'], ['raidProtection','Raid Protection'],
    ['inventoryProtection','Inventory Protection'], ['adminAbuse','Admin Abuse'], ['logs','Security Logs'], ['autoBan','Auto-Ban']
  ];
  const lines = names.map(([k,n]) => `${config.security[k] ? '🟢' : '🔴'} **${n}**`).join('\n');
  const embed = new EmbedBuilder().setTitle('🛡️ مركز الحماية').setColor(0xe74c3c)
    .setDescription(lines + '\n\nكل الإعدادات قابلة للتشغيل والإيقاف من هنا.');
  const rows=[];
  for(let i=0;i<names.length;i+=5){
    rows.push(new ActionRowBuilder().addComponents(...names.slice(i,i+5).map(([k,n]) =>
      new ButtonBuilder().setCustomId(`toggle_security_${k}`).setLabel(n).setStyle(config.security[k] ? ButtonStyle.Success : ButtonStyle.Danger)
    )));
  }
  rows.push(new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('security_scores').setLabel('الإنذارات').setEmoji('🚨').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('panel_back').setLabel('رجوع').setEmoji('⬅️').setStyle(ButtonStyle.Secondary)
  ));
  return { embed, rows };
}

function buildStaffPanel() {
  const rankText = adminService.RANKS.map(([k,n]) => `${config.staff.roles[k] ? '🟢' : '⚪'} ${n}`).join('\n');
  const embed = new EmbedBuilder().setTitle('👑 إدارة الطاقم').setColor(0x9b59b6)
    .setDescription(`**الرتب:**\n${rankText}\n\nكل عمليات الرتب Owner Only.`);
  const rows = [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('staff_promote').setLabel('ترقية الإدارة').setEmoji('⬆️').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('staff_demote').setLabel('تكسير رتبة').setEmoji('💥').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('staff_give').setLabel('إعطاء رتبة').setEmoji('🎁').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('staff_remove').setLabel('سحب رتبة').setEmoji('🚫').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('staff_apply').setLabel('تقديم إدارة').setEmoji('📝').setStyle(ButtonStyle.Secondary)
    ),
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('toggle_staff_system').setLabel('نظام الإدارة').setEmoji('👮').setStyle(config.staff.enabled?ButtonStyle.Success:ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('staff_setup_roles').setLabel('تهيئة الرتب').setEmoji('⚙️').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('panel_back').setLabel('رجوع').setEmoji('⬅️').setStyle(ButtonStyle.Secondary)
    )
  ];
  return { embed, rows };
}

function buildActivationPanel() {
  const embed = new EmbedBuilder().setTitle('🔐 نظام التفعيل').setColor(0x2ecc71)
    .setDescription([
      `${config.activation.enabled ? '🟢' : '🔴'} النظام`,
      `${config.activation.kickUnactivated ? '🟢' : '🔴'} طرد غير المفعّل`,
      `${config.activation.activatedRoleId ? '🟢' : '⚪'} رتبة التفعيل محددة`,
      '', 'ربط Discord ↔ Minecraft يمنع ربط أكثر من حساب Minecraft بنفس Discord والعكس.'
    ].join('\n'));
  const rows=[
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('toggle_activation').setLabel('تشغيل/إيقاف').setEmoji('🔐').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('toggle_kick_unactivated').setLabel('طرد غير المفعّل').setEmoji('👢').setStyle(config.activation.kickUnactivated ? ButtonStyle.Success : ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('activation_link').setLabel('ربط حساب').setEmoji('🔗').setStyle(ButtonStyle.Success)
    ),
    new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('panel_back').setLabel('رجوع').setEmoji('⬅️').setStyle(ButtonStyle.Secondary))
  ];
  return { embed, rows };
}

function buildSettingsPanel() {
  const embed = new EmbedBuilder().setTitle('⚙️ إعدادات النظام').setColor(0x3498db)
    .setDescription(`⏱️ فحص اتصال السيرفر: كل ${config.security.joinCheckIntervalMinutes} دقيقة\n⏳ Trial: ${config.staff.trialDays} يوم\n💾 Backup marker: كل ${config.timing.backupMinutes} دقيقة\n\nالقنوات والأوقات قابلة للتعديل من هذه اللوحة.`);
  const rows=[
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('settings_channels').setLabel('القنوات').setEmoji('📢').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('settings_channels_more').setLabel('قنوات إضافية').setEmoji('📣').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('settings_timing').setLabel('الأوقات').setEmoji('⏰').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('settings_backup').setLabel('Backup Marker').setEmoji('💾').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('settings_stats').setLabel('الإحصائيات').setEmoji('📊').setStyle(ButtonStyle.Secondary)
    ),
    new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('panel_back').setLabel('رجوع').setEmoji('⬅️').setStyle(ButtonStyle.Secondary))
  ];
  return { embed, rows };
}

function buildChannelsModal() {
  const modal=new ModalBuilder().setCustomId('modal_settings_channels').setTitle('📢 إعداد القنوات');
  const fields=[['security','قناة الحماية'],['antiCheat','قناة Anti-Cheat'],['adminLogs','قناة Logs الإدارة'],['applications','قناة التقديم'],['activation','قناة التفعيل']];
  for(const [id,label] of fields) modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId(id).setLabel(`${label} — ID`).setStyle(TextInputStyle.Short).setValue(String(config.channels[id]||'')).setRequired(false)));
  return modal;
}

function buildChannelsMoreModal() {
  const modal=new ModalBuilder().setCustomId('modal_settings_channels_more').setTitle('📣 قنوات إضافية');
  for(const [id,label] of [['activationRequest','قناة طلبات التفعيل — ID'],['alerts','قناة التنبيهات — ID']]) modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(TextInputStyle.Short).setValue(String(id==='activationRequest'?config.activation.requestChannelId:config.channels.alerts)||'').setRequired(false)));
  return modal;
}

function buildTimingModal() {
  const modal=new ModalBuilder().setCustomId('modal_settings_timing').setTitle('⏰ إعداد الأوقات');
  const fields=[['join','فحص اتصال السيرفر بالدقائق',config.security.joinCheckIntervalMinutes],['trial','مدة Trial بالأيام',config.staff.trialDays],['backup','الفاصل بين Backup Marker بالدقائق',config.timing.backupMinutes],['retention','مدة حفظ Logs بالأيام',config.timing.logsRetentionDays],['kick','تأخير طرد غير المفعّل بالثواني',config.activation.kickDelaySeconds]];
  for(const [id,label,value] of fields) modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(TextInputStyle.Short).setValue(String(value)).setRequired(true)));
  return modal;
}

function buildActivationLinkModal() {
  const modal=new ModalBuilder().setCustomId('modal_activation_link').setTitle('🔗 ربط Minecraft ↔ Discord');
  modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('mc_username').setLabel('اسم Minecraft').setStyle(TextInputStyle.Short).setRequired(true)));
  return modal;
}

function buildRankModal(customId, title) {
  const modal = new ModalBuilder().setCustomId(customId).setTitle(title);
  const user = new TextInputBuilder().setCustomId('user').setLabel('Discord User ID أو @mention').setStyle(TextInputStyle.Short).setRequired(true);
  modal.addComponents(new ActionRowBuilder().addComponents(user));
  if (customId === 'modal_staff_give') {
    const rank = new TextInputBuilder().setCustomId('rank').setLabel('الرتبة: Governor / President / Commander / Master / Trial Sentinel').setStyle(TextInputStyle.Short).setRequired(true);
    modal.addComponents(new ActionRowBuilder().addComponents(rank));
  }
  return modal;
}

function buildApplicationModal() {
  const modal = new ModalBuilder().setCustomId('modal_staff_application').setTitle('تقديم على الإدارة');
  for (const [id,label] of [['age','العمر'],['experience','خبرتك بالإدارة'],['hours','كم ساعة تقدر تتواجد؟'],['reason','ليش تريد تنضم للإدارة؟']]) {
    modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(id==='reason'||id==='experience'?TextInputStyle.Paragraph:TextInputStyle.Short).setRequired(true)));
  }
  return modal;
}

/* ==================== لوحة الطقس ==================== */

function buildWeatherPanelEmbed() {
  return new EmbedBuilder()
    .setTitle('🌦️ التحكم بالطقس والوقت')
    .setColor(0x3498db)
    .setDescription('اختر أي وضع تبيه للسيرفر — التغيير يصير فوري داخل اللعبة.')
    .setFooter({ text: 'يتطلب أن يكون حساب البوت Operator (OP) على السيرفر' })
    .setTimestamp();
}

function buildWeatherPanelRows() {
  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('weather_day').setLabel('نهار').setEmoji('☀️').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('weather_night').setLabel('ليل').setEmoji('🌙').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('weather_clear').setLabel('صافي').setEmoji('🌤️').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('weather_rain').setLabel('مطر').setEmoji('🌧️').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('weather_thunder').setLabel('رعد').setEmoji('⛈️').setStyle(ButtonStyle.Danger)
  );

  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('panel_back').setLabel('رجوع').setEmoji('⬅️').setStyle(ButtonStyle.Secondary)
  );

  return [row1, row2];
}

/* ==================== نوافذ الإدخال (Modals) ==================== */

function buildFollowModal() {
  const modal = new ModalBuilder().setCustomId('modal_follow').setTitle('اتبع لاعب');
  const input = new TextInputBuilder()
    .setCustomId('username')
    .setLabel('اسم اللاعب المراد اتباعه')
    .setStyle(TextInputStyle.Short)
    .setRequired(true);
  modal.addComponents(new ActionRowBuilder().addComponents(input));
  return modal;
}

function buildGotoModal() {
  const modal = new ModalBuilder().setCustomId('modal_goto').setTitle('اذهب إلى إحداثيات');
  const x = new TextInputBuilder().setCustomId('x').setLabel('X').setStyle(TextInputStyle.Short).setRequired(true);
  const y = new TextInputBuilder().setCustomId('y').setLabel('Y').setStyle(TextInputStyle.Short).setRequired(true);
  const z = new TextInputBuilder().setCustomId('z').setLabel('Z').setStyle(TextInputStyle.Short).setRequired(true);
  modal.addComponents(
    new ActionRowBuilder().addComponents(x),
    new ActionRowBuilder().addComponents(y),
    new ActionRowBuilder().addComponents(z)
  );
  return modal;
}

function buildPullModal() {
  const modal = new ModalBuilder().setCustomId('modal_pull').setTitle('اسحب لاعب');
  const input = new TextInputBuilder()
    .setCustomId('username')
    .setLabel('اسم اللاعب المراد سحبه')
    .setStyle(TextInputStyle.Short)
    .setRequired(true);
  modal.addComponents(new ActionRowBuilder().addComponents(input));
  return modal;
}

function buildKickModal() {
  const modal = new ModalBuilder().setCustomId('modal_kick').setTitle('اطرد لاعب');
  const username = new TextInputBuilder()
    .setCustomId('username')
    .setLabel('اسم اللاعب المراد طرده')
    .setStyle(TextInputStyle.Short)
    .setRequired(true);
  const reason = new TextInputBuilder()
    .setCustomId('reason')
    .setLabel('السبب (اختياري)')
    .setStyle(TextInputStyle.Short)
    .setRequired(false);
  modal.addComponents(
    new ActionRowBuilder().addComponents(username),
    new ActionRowBuilder().addComponents(reason)
  );
  return modal;
}

function buildBanModal() {
  const modal = new ModalBuilder().setCustomId('modal_ban').setTitle('احظر لاعب');
  const username = new TextInputBuilder()
    .setCustomId('username')
    .setLabel('اسم اللاعب المراد حظره')
    .setStyle(TextInputStyle.Short)
    .setRequired(true);
  const reason = new TextInputBuilder()
    .setCustomId('reason')
    .setLabel('السبب (اختياري)')
    .setStyle(TextInputStyle.Short)
    .setRequired(false);
  modal.addComponents(
    new ActionRowBuilder().addComponents(username),
    new ActionRowBuilder().addComponents(reason)
  );
  return modal;
}

/* ==================== أدوات مساعدة للردود ==================== */

async function replyOk(interaction, content) {
  await interaction.reply({ content, ephemeral: true }).catch(() => {});
}

async function replyErr(interaction, err) {
  await interaction.reply({ content: `❌ ${err.message}`, ephemeral: true }).catch(() => {});
}

function requireAdminOrReply(interaction) {
  if (!isAdmin(interaction)) {
    interaction.reply({ content: '⛔ لا تملك الصلاحية لاستخدام هذا الزر.', ephemeral: true }).catch(() => {});
    return false;
  }
  return true;
}

/* ==================== معالجة تفاعلات الأزرار ==================== */

async function handleButtonInteraction(interaction) {
  const { customId } = interaction;

  if (['security_panel','staff_panel','activation_panel','settings_panel','panic_mode'].includes(customId)) {
    if (!requireAdminOrReply(interaction)) return;
    if (customId === 'security_panel') { const p=buildSecurityPanel(); await interaction.update({embeds:[p.embed],components:p.rows}); return; }
    if (customId === 'staff_panel') { const p=buildStaffPanel(); await interaction.update({embeds:[p.embed],components:p.rows}); return; }
    if (customId === 'activation_panel') { const p=buildActivationPanel(); await interaction.update({embeds:[p.embed],components:p.rows}); return; }
    if (customId === 'settings_panel') { const p=buildSettingsPanel(); await interaction.update({embeds:[p.embed],components:p.rows}); return; }
    if (customId === 'panic_mode') {
      config.security.emergencyLock = !config.security.emergencyLock;
      await configDB.set('security', {...config.security});
      await securityService.recordLog('emergency', { enabled: config.security.emergencyLock, by: interaction.user.id });
      await replyOk(interaction, config.security.emergencyLock ? '🚨 تم تفعيل وضع الطوارئ.' : '🟢 تم إيقاف وضع الطوارئ.');
      return;
    }
  }

  if (customId.startsWith('toggle_security_')) {
    if (!requireAdminOrReply(interaction)) return;
    const key=customId.replace('toggle_security_','');
    if (!(key in config.security)) { await replyErr(interaction,new Error('إعداد غير معروف.')); return; }
    await securityService.setFeature(key,!config.security[key]);
    const p=buildSecurityPanel();
    await interaction.update({embeds:[p.embed],components:p.rows});
    return;
  }

  if (customId === 'security_scores') {
    if (!requireAdminOrReply(interaction)) return;
    const scores=securityService.getScores();
    const text=Object.entries(scores).sort((a,b)=>b[1]-a[1]).slice(0,20).map(([u,v])=>`• ${u}: **${v}**`).join('\n') || 'لا توجد مخالفات مرصودة.';
    await interaction.reply({content:`🚨 **Security Scores**\n${text}`,ephemeral:true});
    return;
  }

  if (customId === 'toggle_staff_system') { if(!requireAdminOrReply(interaction)) return; config.staff.enabled=!config.staff.enabled; await configDB.set('staff',{...config.staff}); const p=buildStaffPanel(); await interaction.update({embeds:[p.embed],components:p.rows}); return; }

  if (customId === 'staff_setup_roles') { if(!requireAdminOrReply(interaction)) return; try { await adminService.ensureRoles(interaction.guild); const p=buildStaffPanel(); await interaction.update({embeds:[p.embed],components:p.rows}); } catch(e){await replyErr(interaction,e);} return; }

  if (customId === 'staff_promote' || customId === 'staff_demote' || customId === 'staff_remove' || customId === 'staff_give') {
    if (!requireAdminOrReply(interaction)) return;
    const map={staff_promote:['modal_staff_promote','ترقية الإدارة'],staff_demote:['modal_staff_demote','تكسير رتبة'],staff_remove:['modal_staff_remove','سحب رتبة'],staff_give:['modal_staff_give','إعطاء رتبة']};
    await interaction.showModal(buildRankModal(...map[customId]));
    return;
  }
  if (customId === 'staff_apply') { await interaction.showModal(buildApplicationModal()); return; }
  if (customId === 'activation_link') { await interaction.showModal(buildActivationLinkModal()); return; }
  if (customId === 'toggle_activation') { if(!requireAdminOrReply(interaction)) return; config.activation.enabled=!config.activation.enabled; await configDB.set('activation',{...config.activation}); const p=buildActivationPanel(); await interaction.update({embeds:[p.embed],components:p.rows}); return; }
  if (customId === 'toggle_kick_unactivated') { if(!requireAdminOrReply(interaction)) return; config.activation.kickUnactivated=!config.activation.kickUnactivated; await configDB.set('activation',{...config.activation}); const p=buildActivationPanel(); await interaction.update({embeds:[p.embed],components:p.rows}); return; }
  if (customId === 'settings_channels_more') { if(!requireAdminOrReply(interaction)) return; await interaction.showModal(buildChannelsMoreModal()); return; }
  if (customId === 'settings_channels') { if(!requireAdminOrReply(interaction)) return; await interaction.showModal(buildChannelsModal()); return; }
  if (customId === 'settings_timing') { if(!requireAdminOrReply(interaction)) return; await interaction.showModal(buildTimingModal()); return; }
  if (customId === 'settings_backup') { if(!requireAdminOrReply(interaction)) return; try { if(botManager.isConnected) botManager.bot.chat('/save-all flush'); await configDB.set('backupMarker',{at:new Date().toISOString(),server:config.minecraft.host}); await securityService.recordLog('backup',{type:'save-all-marker',by:interaction.user.id}); await replyOk(interaction,'💾 تم تنفيذ Save-All وتسجيل نسخة/نقطة استرجاع من النظام.'); } catch(e){await replyErr(interaction,e);} return; }
  if (customId === 'settings_stats') { if(!requireAdminOrReply(interaction)) return; await interaction.reply({content:`📊\nPlayers: ${Object.keys(botManager.bot?.players||{}).length}\nConnected: ${botManager.isConnected?'🟢':'🔴'}\nSecurity: ${config.security.enabled?'🟢':'🔴'}`,ephemeral:true}); return; }

  // ---------- الطقس ----------
  if (customId === 'panel_weather') {
    await interaction.update({ embeds: [buildWeatherPanelEmbed()], components: buildWeatherPanelRows() });
    return;
  }

  if (customId === 'panel_back') {
    await interaction.update({ embeds: [buildMainPanelEmbed()], components: buildMainPanelRows() });
    return;
  }

  if (customId.startsWith('weather_')) {
    if (!requireAdminOrReply(interaction)) return;
    const mode = customId.replace('weather_', '');
    try {
      let label;
      if (mode === 'day' || mode === 'night') {
        label = actions.setTime(botManager, mode);
      } else {
        label = actions.setWeather(botManager, mode);
      }
      await replyOk(interaction, `✅ تم تغيير حالة السيرفر إلى: **${label}**`);
    } catch (err) {
      await replyErr(interaction, err);
    }
    return;
  }

  // ---------- تحديث / معلومات ----------
  if (customId === 'panel_refresh') {
    await interaction.update({ embeds: [buildMainPanelEmbed()], components: buildMainPanelRows() });
    return;
  }

  if (customId === 'panel_players') {
    await interaction.deferReply({ ephemeral: true });
    let players = [];
    try {
      players = actions.getPlayerList(botManager);
    } catch {
      const server = await getServerStatus();
      players = server.playerSample;
    }
    const embed = new EmbedBuilder()
      .setTitle('👥 اللاعبون المتصلون حاليًا')
      .setColor(0x3498db)
      .setDescription(players.length ? players.map((p) => `• ${p}`).join('\n') : 'لا يوجد لاعبون متصلون حاليًا')
      .setTimestamp();
    await interaction.editReply({ embeds: [embed] });
    return;
  }

  if (customId === 'panel_serverinfo') {
    await interaction.deferReply({ ephemeral: true });
    const server = await getServerStatus();
    const uptimeSeconds = botManager.getUptimeSeconds();
    const embed = new EmbedBuilder()
      .setTitle('📈 معلومات السيرفر')
      .setColor(0x9b59b6)
      .addFields(
        { name: 'الحالة', value: server.online ? 'متصل ✅' : 'غير متصل ❌', inline: true },
        { name: 'Ping', value: server.ping !== null ? `${server.ping}ms` : 'غير متاح', inline: true },
        { name: 'الإصدار', value: server.version, inline: true },
        { name: 'عدد اللاعبين', value: `${server.playersOnline}`, inline: true },
        { name: 'الحد الأقصى', value: `${server.playersMax}`, inline: true },
        { name: 'وقت التشغيل', value: uptimeSeconds ? formatDuration(uptimeSeconds) : '—', inline: true }
      )
      .setTimestamp();
    await interaction.editReply({ embeds: [embed] });
    return;
  }

  if (customId === 'panel_coords') {
    try {
      const pos = actions.getCoordinates(botManager);
      const embed = new EmbedBuilder()
        .setTitle('📍 إحداثيات البوت')
        .setColor(0x1abc9c)
        .addFields(
          { name: 'X', value: `${pos.x}`, inline: true },
          { name: 'Y', value: `${pos.y}`, inline: true },
          { name: 'Z', value: `${pos.z}`, inline: true },
          { name: 'البُعد (Dimension)', value: `${pos.dimension}`, inline: false }
        )
        .setTimestamp();
      await interaction.reply({ embeds: [embed], ephemeral: true });
    } catch (err) {
      await replyErr(interaction, err);
    }
    return;
  }

  if (customId === 'panel_reconnect') {
    if (!requireAdminOrReply(interaction)) return;
    botManager.manualReconnect();
    await replyOk(interaction, '🔄 تم إرسال طلب إعادة الاتصال، البوت سيعيد الاتصال خلال لحظات.');
    return;
  }

  // ---------- حركة وسلوك ----------
  if (customId === 'panel_jump') {
    try {
      actions.jump(botManager);
      await replyOk(interaction, '🦘 قفز البوت!');
    } catch (err) {
      await replyErr(interaction, err);
    }
    return;
  }

  if (customId === 'panel_sleep') {
    await interaction.deferReply({ ephemeral: true });
    try {
      await actions.sleepNow(botManager);
      await interaction.editReply('😴 البوت نائم الآن.');
    } catch (err) {
      await interaction.editReply(`❌ ${err.message}`);
    }
    return;
  }

  if (customId === 'panel_wake') {
    await interaction.deferReply({ ephemeral: true });
    try {
      await actions.wakeUp(botManager);
      await interaction.editReply('☀️ البوت استيقظ.');
    } catch (err) {
      await interaction.editReply(`❌ ${err.message}`);
    }
    return;
  }

  if (customId === 'panel_stopfollow') {
    try {
      actions.stopFollow(botManager);
      await replyOk(interaction, '⏹️ تم إيقاف الاتباع.');
    } catch (err) {
      await replyErr(interaction, err);
    }
    return;
  }

  // ---------- أزرار تفتح Modal ----------
  if (customId === 'panel_follow') {
    await interaction.showModal(buildFollowModal());
    return;
  }

  if (customId === 'panel_goto') {
    await interaction.showModal(buildGotoModal());
    return;
  }

  if (customId === 'panel_pull') {
    if (!requireAdminOrReply(interaction)) return;
    await interaction.showModal(buildPullModal());
    return;
  }

  if (customId === 'panel_kick') {
    if (!requireAdminOrReply(interaction)) return;
    await interaction.showModal(buildKickModal());
    return;
  }

  if (customId === 'panel_ban') {
    if (!requireAdminOrReply(interaction)) return;
    await interaction.showModal(buildBanModal());
    return;
  }

  // ---------- قبول / رفض طلبات التقديم على الإدارة ----------
  if (customId.startsWith('app_accept_') || customId.startsWith('app_reject_')) {
    if (!requireAdminOrReply(interaction)) return;
    const applicationService = require('../services/applicationService');
    const accept = customId.startsWith('app_accept_');
    const userId = customId.replace(accept ? 'app_accept_' : 'app_reject_', '');

    await interaction.deferUpdate();
    try {
      const record = await applicationService.decide(userId, accept ? 'accepted' : 'rejected', interaction.user.id);
      await adminService.logAction(accept ? 'application_accept' : 'application_reject', { userId, by: interaction.user.id });

      if (accept) {
        try {
          await adminService.give(interaction.guild, userId, 'trial');
        } catch (e) {
          logger.warn('discord', `تم قبول الطلب لكن تعذر إعطاء رتبة Trial تلقائيًا: ${e.message}`);
        }
      }

      try {
        const member = await interaction.guild.members.fetch(userId);
        await member.send(accept ? '✅ تم قبول طلب انضمامك للإدارة! رحّب فيك.' : '❌ تم رفض طلب انضمامك للإدارة هذه المرة.').catch(() => {});
      } catch { /* تجاهل إن تعذر إرسال DM */ }

      const decidedLine = `\n\n${accept ? '✅ تم القبول' : '❌ تم الرفض'} بواسطة <@${interaction.user.id}>`;
      const original = interaction.message.content || '';
      await interaction.editReply({ content: `${original}${decidedLine}`, components: [] });
    } catch (err) {
      await interaction.followUp({ content: `❌ ${err.message}`, ephemeral: true }).catch(() => {});
    }
    return;
  }
}

/* ==================== معالجة إرسال Modals ==================== */

async function handleModalSubmit(interaction) {
  const { customId } = interaction;

  if (customId === 'modal_staff_promote' || customId === 'modal_staff_demote' || customId === 'modal_staff_remove' || customId === 'modal_staff_give') {
    if (!requireAdminOrReply(interaction)) return;
    const raw=interaction.fields.getTextInputValue('user').trim();
    const userId=(raw.match(/\d{15,25}/)||[])[0];
    if(!userId){await interaction.reply({content:'❌ أرسل Discord User ID أو منشن صالح.',ephemeral:true});return;}
    await interaction.deferReply({ephemeral:true});
    try {
      if(customId==='modal_staff_promote'){const next=await adminService.promote(interaction.guild,userId);await adminService.logAction('promote',{userId,to:next,by:interaction.user.id});await interaction.editReply(`⬆️ تمت الترقية إلى **${adminService.getRank(next)[1]}**.`);}
      else if(customId==='modal_staff_demote'){const next=await adminService.demote(interaction.guild,userId);await adminService.logAction('demote',{userId,to:next,by:interaction.user.id});await interaction.editReply(`💥 تم تنزيل الرتبة إلى **${adminService.getRank(next)[1]}**.`);}
      else if(customId==='modal_staff_remove'){await adminService.remove(interaction.guild,userId);await adminService.logAction('remove',{userId,by:interaction.user.id});await interaction.editReply('🚫 تم سحب كل الرتب الإدارية.');}
      else {const rawRank=interaction.fields.getTextInputValue('rank').trim().toLowerCase(); const aliases={governor:'governor',president:'president',commander:'commander',master:'master','trial sentinel':'trial',trial:'trial'}; const key=aliases[rawRank]; if(!key) throw new Error('اسم الرتبة غير صحيح.'); await adminService.give(interaction.guild,userId,key); await adminService.logAction('give',{userId,to:key,by:interaction.user.id}); await interaction.editReply(`🎁 تم إعطاء رتبة **${adminService.getRank(key)[1]}**.`);}
    } catch(e){await interaction.editReply(`❌ ${e.message}`);}
    return;
  }

  if(customId==='modal_activation_link'){
    const mc=interaction.fields.getTextInputValue('mc_username').trim();
    try { const record=await securityService.createLinkCode(interaction.user.id,mc); await interaction.reply({content:`🔗 رمز الربط الخاص بك: **${record.code}**\nادخل سيرفر Minecraft باسم **${mc}** واكتب في الشات: \`/verify ${record.code}\``,ephemeral:true}); } catch(e){await interaction.reply({content:`❌ ${e.message}`,ephemeral:true});}
    return;
  }

  if(customId==='modal_settings_channels_more') {
    if(!requireAdminOrReply(interaction)) return;
    const activation=interaction.fields.getTextInputValue('activationRequest').trim(); const alerts=interaction.fields.getTextInputValue('alerts').trim();
    if(activation) config.activation.requestChannelId=activation; if(alerts) config.channels.alerts=alerts;
    await configDB.set('activation',{...config.activation}); await configDB.set('channels',{...config.channels});
    await interaction.reply({content:'✅ تم حفظ القنوات الإضافية.',ephemeral:true}); return;
  }

  if(customId==='modal_settings_channels') {
    if(!requireAdminOrReply(interaction)) return;
    for(const key of ['security','antiCheat','adminLogs','applications','activation']) { const v=interaction.fields.getTextInputValue(key).trim(); if(v) config.channels[key]=v; }
    await configDB.set('channels',{...config.channels});
    await interaction.reply({content:'✅ تم حفظ قنوات النظام.',ephemeral:true}); return;
  }

  if(customId==='modal_settings_timing') {
    if(!requireAdminOrReply(interaction)) return;
    const join=Math.max(1,Number(interaction.fields.getTextInputValue('join'))||2);
    const trial=Math.max(1,Number(interaction.fields.getTextInputValue('trial'))||7);
    const backup=Math.max(5,Number(interaction.fields.getTextInputValue('backup'))||360);
    const retention=Math.max(1,Number(interaction.fields.getTextInputValue('retention'))||30);
    const kick=Math.max(0,Number(interaction.fields.getTextInputValue('kick'))||2);
    config.security.joinCheckIntervalMinutes=join; config.staff.trialDays=trial; config.timing.backupMinutes=backup; config.timing.logsRetentionDays=retention; config.activation.kickDelaySeconds=kick;
    await configDB.set('security',{...config.security}); await configDB.set('staff',{...config.staff}); await configDB.set('timing',{...config.timing}); await configDB.set('activation',{...config.activation});
    await interaction.reply({content:'✅ تم حفظ كل الأوقات.',ephemeral:true}); return;
  }

  if(customId==='modal_staff_application'){
    const applicationService=require('../services/applicationService');
    await interaction.deferReply({ephemeral:true});
    try {
      const record=await applicationService.create({userId:interaction.user.id,username:interaction.user.tag,age:interaction.fields.getTextInputValue('age'),experience:interaction.fields.getTextInputValue('experience'),hours:interaction.fields.getTextInputValue('hours'),reason:interaction.fields.getTextInputValue('reason')});
      if(config.channels.applications){
        const ch=await interaction.client.channels.fetch(config.channels.applications);
        const row=new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`app_accept_${record.userId}`).setLabel('قبول').setEmoji('✅').setStyle(ButtonStyle.Success),
          new ButtonBuilder().setCustomId(`app_reject_${record.userId}`).setLabel('رفض').setEmoji('❌').setStyle(ButtonStyle.Danger)
        );
        await ch.send({content:`📝 طلب إدارة جديد من <@${record.userId}>\nالعمر: ${record.age}\nالخبرة: ${record.experience}\nالتواجد: ${record.hours}\nالسبب: ${record.reason}`, components:[row]});
      }
      await interaction.editReply('✅ تم إرسال طلب الإدارة للمراجعة.');
    }catch(e){await interaction.editReply(`❌ ${e.message}`);}
    return;
  }

  if (customId === 'modal_follow') {
    const username = interaction.fields.getTextInputValue('username').trim();
    await interaction.deferReply({ ephemeral: true });
    try {
      actions.followPlayer(botManager, username);
      await interaction.editReply(`✅ البوت بدأ يتبع اللاعب **${username}** الآن.`);
    } catch (err) {
      await interaction.editReply(`❌ ${err.message}`);
    }
    return;
  }

  if (customId === 'modal_goto') {
    const x = Number(interaction.fields.getTextInputValue('x'));
    const y = Number(interaction.fields.getTextInputValue('y'));
    const z = Number(interaction.fields.getTextInputValue('z'));
    if ([x, y, z].some((v) => Number.isNaN(v))) {
      await interaction.reply({ content: '❌ الإحداثيات يجب أن تكون أرقامًا صحيحة.', ephemeral: true });
      return;
    }
    await interaction.deferReply({ ephemeral: true });
    await interaction.editReply(`🚶 البوت يتحرك الآن إلى \`${x}, ${y}, ${z}\` ...`);
    try {
      await actions.goTo(botManager, x, y, z);
      await interaction.followUp({ content: `✅ وصل البوت إلى \`${x}, ${y}, ${z}\`.`, ephemeral: true });
    } catch (err) {
      await interaction.followUp({ content: `❌ تعذر الوصول: ${err.message}`, ephemeral: true });
    }
    return;
  }

  if (customId === 'modal_pull') {
    const username = interaction.fields.getTextInputValue('username').trim();
    await interaction.deferReply({ ephemeral: true });
    try {
      actions.pullPlayer(botManager, username);
      await interaction.editReply(`✅ تم إرسال أمر سحب **${username}** إلى موقع البوت.`);
    } catch (err) {
      await interaction.editReply(`❌ ${err.message}`);
    }
    return;
  }

  if (customId === 'modal_kick') {
    const username = interaction.fields.getTextInputValue('username').trim();
    const reason = interaction.fields.getTextInputValue('reason')?.trim() || null;
    await interaction.deferReply({ ephemeral: true });
    try {
      actions.kickPlayer(botManager, username, reason);
      await interaction.editReply(`✅ تم إرسال أمر طرد **${username}**${reason ? `\nالسبب: ${reason}` : ''}.`);
    } catch (err) {
      await interaction.editReply(`❌ ${err.message}`);
    }
    return;
  }

  if (customId === 'modal_ban') {
    const username = interaction.fields.getTextInputValue('username').trim();
    const reason = interaction.fields.getTextInputValue('reason')?.trim() || null;
    await interaction.deferReply({ ephemeral: true });
    try {
      actions.banPlayer(botManager, username, reason);
      await interaction.editReply(`✅ تم إرسال أمر حظر **${username}**${reason ? `\nالسبب: ${reason}` : ''}.`);
    } catch (err) {
      await interaction.editReply(`❌ ${err.message}`);
    }
    return;
  }
}

module.exports = {
  buildMainPanelEmbed,
  buildMainPanelRows,
  buildWeatherPanelEmbed,
  buildWeatherPanelRows,
  handleButtonInteraction,
  handleModalSubmit,
};
