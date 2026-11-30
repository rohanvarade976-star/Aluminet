import { ROLES } from '../../constants/roles';

// The floating AI bot is for students and alumni, and it stays out of the way on the chat page.
// Layout uses the same rule to leave room at the bottom of the page, so the bot never covers content.
export const isBotVisible = (user, pathname) =>
  !!user
  && [ROLES.STUDENT, ROLES.ALUMNI].includes(user.role)
  && pathname !== '/chat'
  && !pathname.startsWith('/chat/');
