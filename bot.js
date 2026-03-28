const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  MessageFlags,
} = require('discord.js');

// ── Config ───────────────────────────────────────────────────────────────────
const TOKEN     = 'MTQ4NzI5NDQyNjU5NzI5NDA4MA.GacTmX.GreeIYUYNUjylw8bzO0YXrqbrZRoF62ECJoUUM';
const CLIENT_ID = '1487294426597294080';
const GUILD_ID  = '1448506420915081228';

// ── Available packages ────────────────────────────────────────────────────────
const PACKAGES = [
  'gamer',
  'donator',
  'crystal',
  'ultimate',
  'television',
  'fncs2.0',
  'carti',
  'glorious glider',
  'fncs',
  'og pack',
  'dev locker',
];

// ── In-memory stores ──────────────────────────────────────────────────────────
const userPackages = new Map();
const bannedUsers  = new Map();

// ── Slash commands ────────────────────────────────────────────────────────────
const packageChoices = PACKAGES.map(p => ({ name: p, value: p }));

const commands = [
  new SlashCommandBuilder()
    .setName('package')
    .setDescription('Manage packages for a user')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand(sub =>
      sub.setName('add')
        .setDescription('Add a package to an account')
        .addUserOption(opt => opt.setName('user').setDescription('Target user').setRequired(true))
        .addStringOption(opt => opt.setName('package').setDescription('Package to add').setRequired(true).addChoices(...packageChoices))
    )
    .addSubcommand(sub =>
      sub.setName('remove')
        .setDescription('Remove a package from an account')
        .addUserOption(opt => opt.setName('user').setDescription('Target user').setRequired(true))
        .addStringOption(opt => opt.setName('package').setDescription('Package to remove').setRequired(true).addChoices(...packageChoices))
    )
    .addSubcommand(sub =>
      sub.setName('clear')
        .setDescription('Reset all packages on an account')
        .addUserOption(opt => opt.setName('user').setDescription('Target user').setRequired(true))
    )
    .addSubcommand(sub =>
      sub.setName('list')
        .setDescription('List all packages a user has')
        .addUserOption(opt => opt.setName('user').setDescription('Target user').setRequired(true))
    ),

  new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Ban a user from the server and the game')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption(opt => opt.setName('user').setDescription('User to ban').setRequired(true))
    .addStringOption(opt => opt.setName('reason').setDescription('Reason for the ban').setRequired(false))
    .addIntegerOption(opt => opt.setName('delete_days').setDescription('Days of messages to delete (0–7)').setMinValue(0).setMaxValue(7).setRequired(false)),

  new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Unban a user from the server and the game')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addStringOption(opt => opt.setName('user_id').setDescription('User ID to unban').setRequired(true)),

  new SlashCommandBuilder()
    .setName('banlist')
    .setDescription('View all game-banned users')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

].map(c => c.toJSON());

// ── Register commands ─────────────────────────────────────────────────────────
async function registerCommands() {
  const rest = new REST({ version: '10' }).setToken(TOKEN);
  console.log('Registering slash commands...');
  await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: commands });
  console.log('Commands registered ✓');
}

// ── Client ────────────────────────────────────────────────────────────────────
const client = new Client({
  intents: [GatewayIntentBits.Guilds],
  rest: { timeout: 60000 },
});

client.on('clientReady', () => console.log(`✅ Logged in as ${client.user.tag}`));

client.on('error', err => {
  console.error('Client error:', err.message);
  setTimeout(() => client.login(TOKEN), 5000);
});

client.on('disconnect', () => {
  console.log('Disconnected. Reconnecting in 5s...');
  setTimeout(() => client.login(TOKEN), 5000);
});

client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;
  const { commandName } = interaction;

  // ══════════════════════════════════════════════════════════════════════════
  // /package
  // ══════════════════════════════════════════════════════════════════════════
  if (commandName === 'package') {
    const sub  = interaction.options.getSubcommand();
    const user = interaction.options.getUser('user');
    const pkg  = interaction.options.getString('package');
    const uid  = user.id;

    if (!userPackages.has(uid)) userPackages.set(uid, new Set());
    const pkgs = userPackages.get(uid);

    if (sub === 'add') {
      if (pkgs.has(pkg)) {
        return interaction.reply({ embeds: [errorEmbed(`**${user.tag}** already has **${pkg}**.`)], flags: MessageFlags.Ephemeral });
      }
      pkgs.add(pkg);
      const isDevLocker = pkg === 'dev locker';
      return interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(isDevLocker ? 0x9B59B6 : 0x57F287)
            .setTitle(isDevLocker ? '🔐 Dev Locker Granted' : '📦 Package Added')
            .setDescription(`Successfully added **${pkg}** to ${user}`)
            .addFields({ name: 'All Packages', value: listPackages(pkgs) })
            .setFooter({ text: `Managed by ${interaction.user.tag}` })
            .setTimestamp(),
        ],
      });
    }

    if (sub === 'remove') {
      if (!pkgs.has(pkg)) {
        return interaction.reply({ embeds: [errorEmbed(`**${user.tag}** doesn't have **${pkg}**.`)], flags: MessageFlags.Ephemeral });
      }
      pkgs.delete(pkg);
      return interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0xED4245)
            .setTitle('📦 Package Removed')
            .setDescription(`Successfully removed **${pkg}** from ${user}`)
            .addFields({ name: 'Remaining Packages', value: listPackages(pkgs) })
            .setFooter({ text: `Managed by ${interaction.user.tag}` })
            .setTimestamp(),
        ],
      });
    }

    if (sub === 'clear') {
      const count = pkgs.size;
      pkgs.clear();
      return interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0xFEE75C)
            .setTitle('🗑️ Packages Cleared')
            .setDescription(`Successfully reset all packages for ${user}`)
            .addFields({ name: 'Packages Removed', value: `${count} package(s)` })
            .setFooter({ text: `Managed by ${interaction.user.tag}` })
            .setTimestamp(),
        ],
      });
    }

    if (sub === 'list') {
      return interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x5865F2)
            .setTitle(`📋 Packages for ${user.tag}`)
            .setDescription(listPackages(pkgs))
            .setFooter({ text: `Requested by ${interaction.user.tag}` })
            .setTimestamp(),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // /ban
  // ══════════════════════════════════════════════════════════════════════════
  if (commandName === 'ban') {
    const user       = interaction.options.getUser('user');
    const reason     = interaction.options.getString('reason') ?? 'No reason provided';
    const deleteDays = interaction.options.getInteger('delete_days') ?? 0;
    const uid        = user.id;

    if (uid === interaction.user.id) {
      return interaction.reply({ embeds: [errorEmbed('You cannot ban yourself.')], flags: MessageFlags.Ephemeral });
    }

    bannedUsers.set(uid, {
      tag: user.tag, reason,
      bannedAt: new Date().toISOString(),
      bannedBy: interaction.user.tag,
    });

    userPackages.delete(uid);

    try {
      const member = await interaction.guild.members.fetch(uid).catch(() => null);
      if (member) {
        await member.ban({ deleteMessageDays: deleteDays, reason });
      } else {
        await interaction.guild.bans.create(uid, { deleteMessageDays: deleteDays, reason });
      }
    } catch (err) {
      return interaction.reply({ embeds: [errorEmbed(`Game ban stored, but Discord ban failed: ${err.message}`)], flags: MessageFlags.Ephemeral });
    }

    return interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(0xED4245)
          .setTitle('🔨 User Banned')
          .setDescription(`**${user.tag}** has been banned from the server and the game.`)
          .addFields(
            { name: 'User',      value: `${user} (\`${uid}\`)`, inline: true },
            { name: 'Reason',    value: reason,                 inline: true },
            { name: 'Banned By', value: interaction.user.tag,   inline: true },
          )
          .setFooter({ text: 'Packages cleared • Server ban applied • Game ban stored' })
          .setTimestamp(),
      ],
    });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // /unban
  // ══════════════════════════════════════════════════════════════════════════
  if (commandName === 'unban') {
    const userId = interaction.options.getString('user_id').trim();
    const wasGameBanned = bannedUsers.has(userId);
    bannedUsers.delete(userId);

    let discordUnbanned = false;
    try {
      await interaction.guild.bans.remove(userId, `Unbanned by ${interaction.user.tag}`);
      discordUnbanned = true;
    } catch {}

    if (!wasGameBanned && !discordUnbanned) {
      return interaction.reply({ embeds: [errorEmbed(`No ban found for user ID \`${userId}\`.`)], flags: MessageFlags.Ephemeral });
    }

    return interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(0x57F287)
          .setTitle('✅ User Unbanned')
          .addFields(
            { name: 'User ID',          value: userId,                           inline: true },
            { name: 'Discord Unbanned', value: discordUnbanned ? 'Yes' : 'N/A', inline: true },
            { name: 'Game Unbanned',    value: wasGameBanned   ? 'Yes' : 'N/A', inline: true },
          )
          .setFooter({ text: `Unbanned by ${interaction.user.tag}` })
          .setTimestamp(),
      ],
    });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // /banlist
  // ══════════════════════════════════════════════════════════════════════════
  if (commandName === 'banlist') {
    if (bannedUsers.size === 0) {
      return interaction.reply({
        embeds: [new EmbedBuilder().setColor(0x57F287).setTitle('📋 Ban List').setDescription('No users are currently game-banned.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const entries = [...bannedUsers.entries()]
      .map(([uid, d]) => `**${d.tag}** (\`${uid}\`)\nReason: ${d.reason} • Banned by: ${d.bannedBy}`)
      .join('\n\n');

    return interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(0xED4245)
          .setTitle(`🔨 Game Ban List (${bannedUsers.size})`)
          .setDescription(entries.length > 4000 ? entries.slice(0, 4000) + '...' : entries)
          .setFooter({ text: `Requested by ${interaction.user.tag}` })
          .setTimestamp(),
      ],
      flags: MessageFlags.Ephemeral,
    });
  }
});

// ── Helpers ───────────────────────────────────────────────────────────────────
function listPackages(set) {
  if (set.size === 0) return '*None*';
  return [...set].map(p => p === 'dev locker' ? `🔐 ${p}` : `📦 ${p}`).join('\n');
}

function errorEmbed(msg) {
  return new EmbedBuilder().setColor(0xFF0000).setTitle('❌ Error').setDescription(msg);
}

// ── Start ─────────────────────────────────────────────────────────────────────
registerCommands().then(() => client.login(TOKEN));
