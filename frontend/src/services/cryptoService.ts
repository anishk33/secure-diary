import { argon2id } from 'hash-wasm';

// Constants
const SALT_LENGTH = 16;
const IV_LENGTH = 12; // 96 bits for AES-GCM

export interface DerivedKeys {
  encryptionKey: CryptoKey;
  authKey: string; // Hex string for server auth
  salt: Uint8Array;
}

export interface EncryptedData {
  ciphertext: string; // base64
  iv: string; // base64
  salt: string; // base64
}

/**
 * Generates a random salt
 */
export function generateSalt(): Uint8Array {
  return window.crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
}

/**
 * Derive encryption key and auth key from password using Argon2id
 */
export async function deriveKeys(
  password: string,
  salt?: Uint8Array
): Promise<DerivedKeys> {
  const saltArray = salt || generateSalt();

  // Generate 64 bytes: 32 for encryption, 32 for auth
  const hash = await argon2id({
    password: password,
    salt: saltArray,
    iterations: 2,
    memorySize: 16 * 1024, // 16 MB
    parallelism: 1,
    hashLength: 64,
    outputType: 'binary',
  });

  const hashBytes = hash as Uint8Array;


  // Split hash into two parts
  const encryptionKeyBytes = hashBytes.slice(0, 32);
  const authKeyBytes = hashBytes.slice(32, 64);

  // Import encryption key for AES-GCM
  // Fix: Ensure encryptionKeyBytes is treated as ArrayBuffer
  // We copy the bytes to a new Uint8Array to ensure we have a standard ArrayBuffer
  const keyBuffer = encryptionKeyBytes.buffer.slice(encryptionKeyBytes.byteOffset, encryptionKeyBytes.byteOffset + encryptionKeyBytes.byteLength);

  const key = await window.crypto.subtle.importKey(
    "raw",
    keyBuffer,
    { name: "AES-GCM" },
    false, // non-extractable
    ["encrypt", "decrypt"]
  );

  // Convert auth key to hex string
  const authKey = Array.from(authKeyBytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');

  return {
    encryptionKey: key,
    authKey,
    salt: saltArray
  };
}

/**
 * Encrypt data using AES-GCM
 */
/**
 * Encrypt data using an existing CryptoKey (AES-GCM)
 */
export async function encryptWithKey(
  data: string,
  key: CryptoKey,
  salt: string = '' // Optional salt string to include in the output for reference/compatibility
): Promise<EncryptedData> {
  const iv = window.crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const encoder = new TextEncoder();
  const encodedData = encoder.encode(data);

  const encryptedContent = await window.crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: iv,
    },
    key,
    encodedData
  );

  return {
    ciphertext: arrayBufferToBase64(encryptedContent),
    iv: arrayBufferToBase64(iv),
    salt: salt,
  };
}

/**
 * Encrypt binary data using an existing CryptoKey (AES-GCM)
 */
export async function encryptBinaryWithKey(
  data: ArrayBuffer | Uint8Array,
  key: CryptoKey,
  salt: string = ''
): Promise<EncryptedData> {
  const iv = window.crypto.getRandomValues(new Uint8Array(IV_LENGTH));

  const encryptedContent = await window.crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: iv,
    },
    key,
    data as ArrayBuffer
  );

  return {
    ciphertext: arrayBufferToBase64(encryptedContent),
    iv: arrayBufferToBase64(iv),
    salt: salt,
  };
}


/**
 * Decrypt data using an existing CryptoKey (AES-GCM)
 */
export async function decryptWithKey(
  encrypted: EncryptedData,
  key: CryptoKey
): Promise<string> {
  const iv = base64ToArrayBuffer(encrypted.iv);
  const ciphertext = base64ToArrayBuffer(encrypted.ciphertext);

  try {
    const decryptedContent = await window.crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: new Uint8Array(iv),
      },
      key,
      ciphertext
    );

    const decoder = new TextDecoder();
    return decoder.decode(decryptedContent);
  } catch {
    throw new Error('Decryption failed. Incorrect key or corrupted data.');
  }
}

/**
 * Decrypt binary data using an existing CryptoKey (AES-GCM)
 */
export async function decryptBinaryWithKey(
  encrypted: EncryptedData,
  key: CryptoKey
): Promise<ArrayBuffer> {
  const iv = base64ToArrayBuffer(encrypted.iv);
  const ciphertext = base64ToArrayBuffer(encrypted.ciphertext);

  try {
    const decryptedContent = await window.crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: new Uint8Array(iv),
      },
      key,
      ciphertext
    );

    return decryptedContent;
  } catch {
    throw new Error('Decryption failed. Incorrect key or corrupted data.');
  }
}


/**
 * Encrypt data using Password (derives key first)
 */
export async function encrypt(
  data: string,
  password: string,
  salt?: Uint8Array
): Promise<EncryptedData> {
  const { encryptionKey: key, salt: usedSalt } = await deriveKeys(password, salt);
  const saltStr = arrayBufferToBase64(usedSalt);
  return encryptWithKey(data, key, saltStr);
}

/**
 * Decrypt data using Password (derives key first)
 */
export async function decrypt(
  encrypted: EncryptedData,
  password: string
): Promise<string> {
  const salt = base64ToArrayBuffer(encrypted.salt);
  const { encryptionKey: key } = await deriveKeys(password, new Uint8Array(salt));
  return decryptWithKey(encrypted, key);
}

// Helper utils
function arrayBufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  let binary = '';
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary_string = window.atob(base64);
  const len = binary_string.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary_string.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Generate a recovery passphrase
 * slightly better word list or just simple implementation for MVP
 */
export function generateRecoveryPassphrase(): string {
  const words = [
    'abandon', 'ability', 'able', 'about', 'above', 'absent', 'absorb', 'abstract',
    'absurd', 'abuse', 'access', 'accident', 'account', 'accuse', 'achieve', 'acid',
    'acoustic', 'acquire', 'across', 'act', 'action', 'actor', 'actual', 'adapt',
    'add', 'addict', 'address', 'adjust', 'admit', 'adult', 'advance', 'advice',
    'airport', 'alarm', 'album', 'alcohol', 'alien', 'all', 'alley', 'allow',
    'almost', 'alone', 'alpha', 'already', 'also', 'alter', 'always', 'amateur',
    'amazing', 'among', 'amount', 'amused', 'analyst', 'anchor', 'ancient', 'anger',
    'angle', 'angry', 'animal', 'ankle', 'announce', 'annual', 'another', 'answer',
    'antenna', 'antique', 'anxiety', 'any', 'apart', 'apology', 'appear', 'apple',
    'approve', 'april', 'arch', 'arctic', 'area', 'arena', 'argue', 'arm',
    'armed', 'armor', 'army', 'around', 'arrange', 'arrest', 'arrive', 'arrow',
    'art', 'artefact', 'artist', 'artwork', 'ask', 'aspect', 'assault', 'asset',
    'assist', 'assume', 'asthma', 'athlete', 'atom', 'attack', 'attend', 'attitude',
    'attract', 'auction', 'audit', 'august', 'aunt', 'author', 'auto', 'autumn',
    'average', 'avocado', 'avoid', 'awake', 'aware', 'away', 'awesome', 'awful',
    'awkward', 'axis', 'baby', 'bachelor', 'bacon', 'badge', 'bag', 'balance',
    'balcony', 'ball', 'bamboo', 'banana', 'banner', 'bar', 'barely', 'bargain',
    'barrel', 'base', 'basic', 'basket', 'battle', 'beach', 'bean', 'beauty',
    'because', 'become', 'beef', 'before', 'begin', 'behave', 'behind', 'believe',
    'below', 'belt', 'bench', 'benefit', 'best', 'betray', 'better', 'between',
    'beyond', 'bicycle', 'bid', 'bike', 'bind', 'biology', 'bird', 'birth',
    'bitter', 'black', 'blade', 'blame', 'blanket', 'blast', 'bleak', 'bless',
    'blind', 'blood', 'blossom', 'blouse', 'blue', 'blur', 'blush', 'board',
    'boat', 'body', 'boil', 'bomb', 'bone', 'bonus', 'book', 'boost',
    'border', 'boring', 'borrow', 'boss', 'bottom', 'bounce', 'box', 'boy',
    'bracket', 'brain', 'brand', 'brass', 'brave', 'bread', 'breeze', 'brick',
    'bridge', 'brief', 'bright', 'bring', 'brisk', 'broccoli', 'broken', 'bronze',
    'broom', 'brother', 'brown', 'brush', 'bubble', 'buddy', 'budget', 'buffalo',
    'build', 'bulb', 'bulk', 'bullet', 'bundle', 'bunker', 'burden', 'burger',
    'burst', 'bus', 'business', 'busy', 'butter', 'buyer', 'buzz', 'cabbage',
    'cabin', 'cable', 'cactus', 'cage', 'cake', 'call', 'calm', 'camera',
    'camp', 'can', 'canal', 'cancel', 'candy', 'cannon', 'canoe', 'canvas',
    'canyon', 'capable', 'capital', 'captain', 'car', 'carbon', 'card', 'cargo',
    'carpet', 'carry', 'cart', 'case', 'cash', 'casino', 'castle', 'casual',
    'cat', 'catalog', 'catch', 'category', 'cattle', 'caught', 'cause', 'caution',
    'cave', 'ceiling', 'celery', 'cement', 'census', 'century', 'cereal', 'certain',
    'chair', 'chalk', 'champion', 'change', 'chaos', 'chapter', 'charge', 'chase',
    'chat', 'cheap', 'check', 'cheese', 'chef', 'cherry', 'chest', 'chicken',
    'chief', 'child', 'chimney', 'choice', 'choose', 'chronic', 'chuckle', 'chunk',
    'churn', 'cigar', 'cinnamon', 'circle', 'citizen', 'city', 'civil', 'claim',
    'clap', 'clarify', 'claw', 'clay', 'clean', 'clerk', 'clever', 'click',
    'client', 'cliff', 'climb', 'clinic', 'clip', 'clock', 'clog', 'close',
    'cloth', 'cloud', 'clown', 'club', 'clump', 'cluster', 'clutch', 'coach',
    'coast', 'coconut', 'code', 'coffee', 'coil', 'coin', 'collect', 'color',
    'column', 'combine', 'come', 'comfort', 'comic', 'common', 'company', 'concert',
    'connect', 'consider', 'control', 'convince', 'cook', 'cool', 'copper', 'copy',
    'coral', 'core', 'corn', 'correct', 'cost', 'cotton', 'couch', 'country',
    'couple', 'course', 'cousin', 'cover', 'coyote', 'crack', 'cradle', 'craft',
    'cram', 'crane', 'crash', 'crater', 'crawl', 'crazy', 'cream', 'credit',
    'creek', 'crew', 'cricket', 'crime', 'crisp', 'critic', 'crop', 'cross',
    'crouch', 'crowd', 'crucial', 'cruel', 'cruise', 'crumble', 'crunch', 'crush',
    'cry', 'crystal', 'cube', 'culture', 'cup', 'cupboard', 'curious', 'current',
    'curtain', 'curve', 'cushion', 'custom', 'cute', 'cycle', 'dad', 'damage',
    'damp', 'dance', 'danger', 'daring', 'dash', 'daughter', 'dawn', 'day',
    'deal', 'debate', 'debris', 'debt', 'decade', 'decay', 'decide', 'deck',
    'decorate', 'decrease', 'deer', 'defense', 'define', 'defy', 'degree', 'delay',
    'deliver', 'demand', 'demise', 'denial', 'dentist', 'deny', 'depart', 'depend',
    'deposit', 'depth', 'deputy', 'derive', 'describe', 'desert', 'design', 'desk',
    'despair', 'destroy', 'detail', 'detect', 'develop', 'device', 'devote', 'diagram',
    'dial', 'diamond', 'diary', 'dice', 'diesel', 'diet', 'differ', 'digital',
    'dignity', 'dilemma', 'dinner', 'dinosaur', 'direct', 'dirt', 'disagree', 'discover',
    'disease', 'dish', 'dismiss', 'disorder', 'display', 'distance', 'divert', 'divide',
    'divorce', 'dizzy', 'doctor', 'document', 'dog', 'doll', 'dolphin', 'domain',
    'donate', 'donkey', 'donor', 'door', 'dose', 'double', 'dove', 'draft',
    'dragon', 'drama', 'drastic', 'draw', 'dream', 'dress', 'drift', 'drill',
    'drink', 'drip', 'drive', 'drop', 'drum', 'dry', 'duck', 'dumb', 'dune',
    'during', 'dust', 'dutch', 'duty', 'dwarf', 'dynamic', 'eager', 'eagle',
    'early', 'earn', 'earth', 'easily', 'east', 'easy', 'echo', 'ecology',
    'economy', 'edge', 'edit', 'educate', 'effort', 'egg', 'eight', 'either',
    'elbow', 'elder', 'electric', 'elegant', 'element', 'elephant', 'elevator', 'elite',
    'else', 'embark', 'embody', 'embrace', 'emerge', 'emotion', 'employ', 'empower',
    'empty', 'enable', 'enact', 'end', 'endless', 'endorse', 'enemy', 'energy',
    'enforce', 'engage', 'engine', 'enhance', 'enjoy', 'enlist', 'enough', 'enrich',
    'enroll', 'ensure', 'enter', 'entire', 'entry', 'envelope', 'episode', 'equal',
    'equip', 'era', 'erase', 'erode', 'erosion', 'error', 'erupt', 'escape',
    'essay', 'essence', 'estate', 'eternal', 'ethics', 'evidence', 'evil', 'evoke',
    'evolve', 'exact', 'example', 'excess', 'exchange', 'excite', 'exclude', 'excuse',
    'execute', 'exercise', 'exhaust', 'exhibit', 'exile', 'exist', 'exit', 'exotic',
    'expand', 'expect', 'expire', 'explain', 'expose', 'express', 'extend', 'extra',
    'eye', 'eyebrow', 'fabric', 'face', 'faculty', 'fade', 'faint', 'faith',
    'fall', 'false', 'fame', 'family', 'famous', 'fan', 'fancy', 'fantasy',
    'farm', 'fashion', 'fat', 'fatal', 'father', 'fatigue', 'fault', 'favorite',
    'feature', 'february', 'federal', 'fee', 'feed', 'feel', 'female', 'fence',
    'festival', 'fetch', 'fever', 'few', 'fiber', 'fiction', 'field', 'figure',
    'file', 'film', 'filter', 'final', 'find', 'fine', 'finger', 'finish',
    'fire', 'firm', 'first', 'fiscal', 'fish', 'fit', 'fitness', 'fix',
    'flag', 'flame', 'flash', 'flat', 'flavor', 'flee', 'flight', 'flip',
    'float', 'flock', 'floor', 'flower', 'fluid', 'flush', 'fly', 'foam',
    'focus', 'fog', 'foil', 'fold', 'follow', 'food', 'foot', 'force',
    'forest', 'forget', 'fork', 'fortune', 'forum', 'forward', 'fossil', 'foster',
    'found', 'fox', 'fragile', 'frame', 'frequent', 'fresh', 'friend', 'fringe',
    'frog', 'front', 'frost', 'frown', 'frozen', 'fruit', 'fuel', 'fun',
    'funny', 'furnace', 'fury', 'future', 'gadget',
  ];

  const randomWords: string[] = [];
  // Use crypto random for indices
  const randomValues = new Uint32Array(12);
  window.crypto.getRandomValues(randomValues);

  for (let i = 0; i < 12; i++) {
    const index = randomValues[i] % words.length;
    randomWords.push(words[index]);
  }

  return randomWords.join('-');
}
