// One door to the server. Errors come back as short codes and are turned into plain words here.
import { useCallback, useEffect, useRef, useState } from 'react';
import { learnScene } from './geo.js';

const WORDS = {
  accept_all: ['Agree to every line first.', 'आधी प्रत्येक ओळ मान्य करा.', 'पहले हर पंक्ति को मानें।'],
  officer_name: ['Write your full name.', 'तुमचे पूर्ण नाव लिहा.', 'अपना पूरा नाम लिखें।'],
  reason_needed: ['Write the reason for this decision.', 'या निर्णयाचे कारण लिहा.', 'इस फ़ैसले का कारण लिखें।'],
  decision_changed: [
    'Someone else has just decided this claim. Close this window and look again.',
    'दुसऱ्या कोणी आत्ताच या दाव्यावर निर्णय दिला आहे. ही खिडकी बंद करून पुन्हा पहा.',
    'किसी और ने अभी इस दावे पर फ़ैसला दिया है। यह खिड़की बंद करके दोबारा देखें।',
  ],
  offline: [
    'No internet right now. Check the connection and try again.',
    'सध्या इंटरनेट नाही. कनेक्शन तपासून पुन्हा प्रयत्न करा.',
  ],
  server: ['Something went wrong on the server. Try again.', 'सर्व्हरवर अडचण आली. पुन्हा प्रयत्न करा.'],
  login_needed: ['Please log in again.', 'कृपया पुन्हा लॉग इन करा.'],
  farmers_file: [
    'The farmer sent this file. Only files added by the office can be removed.',
    'ही फाइल शेतकऱ्याने पाठवली आहे. फक्त कार्यालयाने जोडलेल्या फाइल काढता येतात.',
  ],
  not_allowed: ['This account cannot open that.', 'या खात्यातून हे उघडता येत नाही.'],
  not_found: ['This was not found.', 'हे सापडले नाही.'],
  wrong_login: ['The login or password is wrong.', 'लॉग इन किंवा पासवर्ड चुकीचा आहे.'],
  wrong_code: ['That code is wrong or already used.', 'हा कोड चुकीचा आहे किंवा आधीच वापरला आहे.'],
  locked: [
    'Too many wrong tries. This account is locked for 15 minutes.',
    'खूप वेळा चुकीचा प्रयत्न झाला. हे खाते 15 मिनिटांसाठी बंद आहे.',
  ],
  too_many_tries: ['Too many tries. Wait one minute.', 'खूप प्रयत्न झाले. एक मिनिट थांबा.'],
  too_many_requests: ['Too many requests. Wait one minute.', 'खूप विनंत्या झाल्या. एक मिनिट थांबा.'],
  too_many: ['You already have 10 open claims.', 'तुमचे आधीच 10 दावे सुरू आहेत.'],
  weak_password: ['Use at least 10 characters that are hard to guess.', 'किमान 10 अक्षरे वापरा, जी ओळखायला कठीण असतील.'],
  weak_pin: ['Use 6 digits that are hard to guess, not 123456.', 'ओळखायला कठीण असे 6 अंक वापरा, 123456 नको.'],
  already_exists: ['This is already registered.', 'हे आधीच नोंदलेले आहे.'],
  already_answered: ['These answers are already saved. Thank you.', 'ही उत्तरे आधीच जतन झाली आहेत. धन्यवाद.'],
  link_expired: [
    'This link has expired. Ask the officer for a new one.',
    'या लिंकची मुदत संपली आहे. अधिकाऱ्यांकडून नवीन लिंक घ्या.',
  ],
  consent_needed: ['Consent is needed before anything is saved.', 'काहीही जतन करण्यापूर्वी संमती आवश्यक आहे.'],
  adults_only: ['Only people aged 18 or older can use this.', 'फक्त 18 वर्षे किंवा त्याहून मोठ्या व्यक्ती हे वापरू शकतात.'],
  claim_closed: ['This claim is closed because consent was withdrawn.', 'संमती मागे घेतल्यामुळे हा दावा बंद आहे.'],
  field_needed: ['Mark the field on the map first.', 'आधी नकाशावर शेत दाखवा.'],
  bad_shape: ['That shape does not work. Draw the field edge again.', 'हा आकार चालत नाही. शेताची कड पुन्हा काढा.'],
  outside: ['The field is outside the village picture.', 'शेत गावाच्या चित्राबाहेर आहे.'],
  bad_value: ['Something is missing or not filled correctly.', 'काहीतरी राहिले आहे किंवा चुकीचे भरले आहे.'],
  no_such_form: ['There is no form with this number.', 'या क्रमांकाचा अर्ज नाही.'],
  form_used: ['This form is already entered.', 'हा अर्ज आधीच भरला आहे.'],
  too_big: ['The file is too big. The limit is 10 MB.', 'फाइल खूप मोठी आहे. मर्यादा 10 MB आहे.'],
  wrong_file: ['Only JPG, PNG or PDF files work here.', 'येथे फक्त JPG, PNG किंवा PDF फाइल चालते.'],
  pdf_needed: ['Choose the claim file as a PDF.', 'दावा फाइल PDF स्वरूपात निवडा.'],
  picture_needed: [
    'The paper reader needs a photo or scan, not a PDF.',
    'कागद वाचण्यासाठी फोटो किंवा स्कॅन हवा, PDF नाही.',
  ],
  reader_off: [
    'The paper reader is not installed on this server. Type the details.',
    'या सर्व्हरवर कागद वाचक नाही. माहिती टाइप करा.',
  ],
  cannot_read: ['This paper could not be read. Type the details.', 'हा कागद वाचता आला नाही. माहिती टाइप करा.'],
  no_phone_account: ['This farmer has no phone login.', 'या शेतकऱ्याचे फोन लॉग इन नाही.'],
  declaration_needed: [
    'The self declaration is needed before a claim is saved.',
    'दावा जतन करण्यापूर्वी स्वयंघोषणा आवश्यक आहे.',
  ],
  wrong_person: ['This person cannot answer in this place.', 'ही व्यक्ती या जागी उत्तर देऊ शकत नाही.'],
  person_used: [
    'This person is already asked for this claim. Choose someone else.',
    'या दाव्यासाठी या व्यक्तीला आधीच विचारले आहे. दुसरी व्यक्ती निवडा.',
  ],
  person_passed: [
    'This person said they do not know this field. Choose someone else.',
    'या व्यक्तीने हे शेत माहीत नसल्याचे सांगितले आहे. दुसरी व्यक्ती निवडा.',
  ],
  photo_private: [
    'The farmer agreed before photos could be shown to witnesses, so this photo stays with the office.',
    'साक्षीदाराला फोटो दाखवण्याबद्दल सांगण्याआधी शेतकऱ्याने संमती दिली होती, त्यामुळे हा फोटो कार्यालयातच राहतो.',
  ],
  google_off: ['Google sign-in is not set up on this server.', 'या सर्व्हरवर Google साइन इन चालू नाही.'],
  google_again: ['That took too long. Sign in with Google again.', 'खूप वेळ झाला. Google ने पुन्हा साइन इन करा.'],
  google_failed: ['Google sign-in did not finish. Try again.', 'Google साइन इन पूर्ण झाले नाही. पुन्हा प्रयत्न करा.'],
  disaster_closed: [
    'New claims for this disaster are stopped. Ask the office.',
    'या आपत्तीसाठी नवीन दावे थांबवले आहेत. कार्यालयाला विचारा.',
    'इस आपदा के नए दावे रोक दिए गए हैं। दफ़्तर से पूछें।',
  ],
  write_something: ['Write a few words first.', 'आधी काही शब्द लिहा.'],
  too_early: ['The erase date has not come yet.', 'पुसण्याची तारीख अजून आलेली नाही.'],
  place_too_big: [
    'The box is too big. Keep it under 6 km on each side.',
    'चौकट खूप मोठी आहे. प्रत्येक बाजू 6 किमीपेक्षा कमी ठेवा.',
  ],
  place_too_small: ['The box is too small. Make it at least 400 m wide.', 'चौकट खूप लहान आहे. किमान 400 मीटर रुंद करा.'],
  place_outside: ['Choose a place inside India.', 'भारतातील ठिकाण निवडा.'],
  place_date: ['Choose a date between March 2017 and today.', 'मार्च 2017 ते आजपर्यंतची तारीख निवडा.'],
  place_no_radar: [
    'No matching radar pictures were found for these dates.',
    'या तारखांसाठी जुळणारी रडार चित्रे सापडली नाहीत.',
  ],
  place_cloudy: [
    'Every picture near this date is cloudy. Try another date.',
    'या तारखेजवळची सर्व चित्रे ढगाळ आहेत. दुसरी तारीख निवडा.',
  ],
  place_busy: [
    'The free satellite library is busy and asked us to slow down. Try again in a few minutes.',
    'मोफत उपग्रह संग्रह सध्या व्यस्त आहे. काही मिनिटांनी पुन्हा प्रयत्न करा.',
  ],
  place_offline: [
    'The satellite library cannot be reached now. The saved examples still work.',
    'उपग्रह संग्रहाशी सध्या संपर्क होत नाही. जतन केलेली उदाहरणे चालतात.',
  ],
  place_refused: [
    'The satellite library did not give this picture. Try a nearby place or date.',
    'उपग्रह संग्रहाने हे चित्र दिले नाही. जवळचे ठिकाण किंवा तारीख निवडा.',
  ],
};

export const errorPair = (code) => WORDS[code] || WORDS.server;

export class ApiError extends Error {
  constructor(code, status) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

export const side = () => (window.location.pathname.startsWith('/farmer') ? 'farmer' : 'staff');

let skew = 0;
export const serverNow = () => Date.now() + skew;

const busy = (n) => window.dispatchEvent(new CustomEvent('dz-busy', { detail: n }));
export async function call(path, more) {
  busy(1);
  try {
    return await ask(path, more);
  } finally {
    busy(-1);
  }
}
async function ask(path, { method, body, form, signal } = {}) {
  const init = {
    // officers and farmers have separate logins, so both can be open in one browser
    method: method || (body || form ? 'POST' : 'GET'),
    headers: { 'X-Dastavez': '1', 'X-Side': side() },
    credentials: 'same-origin',
    signal,
  };
  if (form) init.body = form;
  else if (body) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  let r;
  try {
    r = await fetch(`/api${path}`, init);
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new ApiError('offline', 0);
  }
  const at = Date.parse(r.headers.get('date'));
  if (at && Math.abs(at - Date.now()) > 3000) skew = at - Date.now();
  if (!r.ok) {
    const code = (await r.json().catch(() => ({}))).error || 'server';
    if (r.status === 401 && code === 'login_needed') window.dispatchEvent(new Event('dastavez:out'));
    throw new ApiError(code, r.status);
  }
  if (!(r.headers.get('content-type') || '').includes('json')) return r.blob();
  const d = await r.json();
  (Array.isArray(d) ? d : [d]).forEach((x) => learnScene(x?.scene_meta));
  return d;
}

export const post = (path, body = {}) => call(path, { body, method: 'POST' });

/** Loads data and keeps the old data on screen while it refreshes. */
export function useApi(path) {
  const [s, set] = useState({ data: null, error: null, loading: !!path });
  const last = useRef(path);
  const load = useCallback(async () => {
    if (!path) return;
    try {
      const data = await call(path);
      if (last.current === path) set({ data, error: null, loading: false });
    } catch (e) {
      if (last.current === path) set((o) => ({ ...o, error: e, loading: false }));
    }
  }, [path]);
  useEffect(() => {
    if (last.current !== path) set({ data: null, error: null, loading: !!path });
    last.current = path;
    load();
  }, [path, load]);
  return { ...s, reload: load };
}

// One live line to the server, shared by every part of the screen. A 3-second check is the backup.
const ears = new Set();
let line = null,
  timer = null;
const tell = (e) => ears.forEach((f) => f(e));
function listen() {
  const poll = () => {
    timer ??= setInterval(() => document.visibilityState === 'visible' && tell({}), 3000);
  };
  try {
    line = new EventSource('/api/stream');
    line.onopen = () => {
      clearInterval(timer);
      timer = null;
    };
    line.onmessage = (m) => tell(JSON.parse(m.data));
    line.onerror = poll;
  } catch {
    poll();
  }
}
export function useLive(onChange) {
  const fn = useRef(onChange);
  fn.current = onChange;
  useEffect(() => {
    const f = (e) => fn.current(e);
    ears.add(f);
    if (!line) listen();
    return () => {
      ears.delete(f);
      if (ears.size) return;
      line?.close();
      line = null;
      clearInterval(timer);
      timer = null;
    };
  }, []);
}

export function saveBlob(blob, name) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
