/**
 * Study groups: all database logic and rules (membership, capacity, messages).
 * Rule errors are thrown as ApiError; the controller just passes them on.
 */
const StudyGroup = require('./studyGroups.model');
const ApiError = require('../../utils/ApiError');
const escapeRegex = require('../../utils/escapeRegex');
const { parsePagination, pageInfo } = require('../../utils/paginate');
const { createNotification } = require('../notifications/notifications.service');
const { awardAchievement } = require('../achievements/achievements.service');

// What a client may set when creating a group (the creator is always the caller and the first member)
const CREATE_FIELDS = ['name', 'description', 'subject', 'maxMembers', 'tags', 'schedule', 'meetLink', 'isPublic', 'department'];

const MAX_STORED_MESSAGES = 100;

async function createGroup(user, input) {
  const data = {};
  CREATE_FIELDS.forEach((field) => { if (input[field] !== undefined) data[field] = input[field]; });

  let group;
  try {
    group = await StudyGroup.create({ ...data, creator: user._id, members: [user._id] });
  } catch (err) {
    if (err.name === 'ValidationError') throw ApiError.badRequest(err.message);
    throw err;
  }
  await group.populate('creator', 'name avatar');
  return group;
}

async function listGroups(query) {
  const { search, department } = query;
  const { page, limit, skip } = parsePagination(query);
  const filter = { isActive: true, isPublic: true };
  if (department) filter.department = department;
  if (search) {
    const re = new RegExp(escapeRegex(search), 'i'); // plain text, not a pattern
    filter.$or = [{ name: re }, { subject: re }, { tags: re }];
  }
  const [groups, total] = await Promise.all([
    StudyGroup.find(filter)
      .populate('creator', 'name avatar')
      .populate('members', 'name avatar')
      .sort({ createdAt: -1 })
      .skip(skip).limit(limit),
    StudyGroup.countDocuments(filter),
  ]);
  return { groups, ...pageInfo({ total, page, limit }) };
}

async function listMyGroups(user) {
  const groups = await StudyGroup.find({ members: user._id })
    .populate('creator', 'name avatar')
    .populate('members', 'name avatar')
    .sort({ updatedAt: -1 });
  return { groups };
}

// Join, or leave if already a member
async function toggleMembership(user, id, io) {
  const group = await StudyGroup.findById(id);
  if (!group) throw ApiError.notFound('Group not found');

  if (group.members.some((m) => m.equals(user._id))) {
    await StudyGroup.findByIdAndUpdate(id, { $pull: { members: user._id } });
    return { joined: false, message: 'Left group' };
  }

  if (!group.isActive) throw ApiError.badRequest('This study group is no longer active');
  if (!group.isPublic && user.role !== 'admin' && !group.creator.equals(user._id)) {
    throw ApiError.forbidden('This study group is private');
  }

  // Atomic capacity check: only adds the member while there is room
  const updated = await StudyGroup.findOneAndUpdate(
    { _id: id, isActive: true, $expr: { $lt: [{ $size: '$members' }, '$maxMembers'] } },
    { $addToSet: { members: user._id } },
    { new: true }
  );
  if (!updated) throw ApiError.badRequest('Group is full');

  // study_leader achievement once the group has 5+ members
  if (updated.members.length >= 5) {
    awardAchievement(updated.creator, 'study_leader', io).catch(() => {});
  }
  await createNotification({
    recipient: updated.creator, sender: user._id, type: 'study_group_invite',
    title: `${user.name} joined your study group`,
    message: `"${updated.name}" now has ${updated.members.length} members`,
    link: `/study-groups`, io
  }).catch(() => {});
  return { joined: true, message: 'Joined group' };
}

// Members only. Keeps the last 100 messages and pushes the new one to the group's socket room.
async function addMessage(user, id, content, io) {
  const group = await StudyGroup.findById(id);
  if (!group) throw ApiError.notFound('Not found');
  if (!group.members.some((m) => m.equals(user._id))) throw ApiError.forbidden('Not a member');

  group.messages.push({ sender: user._id, content });
  if (group.messages.length > MAX_STORED_MESSAGES) group.messages = group.messages.slice(-MAX_STORED_MESSAGES);
  await group.save();

  const lastMsg = group.messages[group.messages.length - 1];
  if (io) io.to(`group:${group._id}`).emit('group_message', { ...lastMsg.toObject(), senderName: user.name });
  return { message: lastMsg };
}

async function getGroup(user, id) {
  const group = await StudyGroup.findById(id)
    .populate('creator', 'name avatar role')
    .populate('members', 'name avatar role department')
    .populate('messages.sender', 'name avatar');
  if (!group) throw ApiError.notFound('Not found');

  const isMember = group.members.some((m) => (m._id || m).equals(user._id));
  if (!group.isPublic && user.role !== 'admin' && !isMember) {
    throw ApiError.forbidden('This study group is private');
  }
  return group;
}

module.exports = { createGroup, listGroups, listMyGroups, toggleMembership, addMessage, getGroup };
