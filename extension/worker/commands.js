import { contacts } from './data.js';
import { friendWatches, importHistory, recordWatch } from './history.js';
import {
  directThread,
  inbox,
  listConversations,
  reply,
  sendDirect,
  sendVideo,
  videoThread,
} from './messages.js';
import { generateParty, parties, partyThread, sendPartyMessage } from './parties.js';

export function youtubePage(value) {
  if (!URL.canParse(value)) return null;
  const page = new URL(value);
  return ['https://www.youtube.com', 'https://m.youtube.com'].includes(page.origin) ? page : null;
}

// Session and browser actions stay in background.js. These handlers only
// receive the verified account and sender context supplied by the worker.
const handlers = {
  FRIENDS: async (context) => ({ friends: (await contacts(context)).friends }),
  INBOX: inbox,
  CONVERSATIONS: listConversations,
  THREAD: videoThread,
  SEND: sendVideo,
  REPLY: reply,
  MESSAGES: directThread,
  MESSAGE: sendDirect,
  PARTIES: parties,
  PARTY_THREAD: partyThread,
  PARTY_MESSAGE: sendPartyMessage,
  GENERATE_PARTY: generateParty,
  WATCHES: friendWatches,
  RECORD_WATCH: recordWatch,
  IMPORT_HISTORY: importHistory,
};

export async function runCommand(context, message) {
  if (!Object.hasOwn(handlers, message.type)) throw new Error('Unknown action.');
  return handlers[message.type](context, message);
}
