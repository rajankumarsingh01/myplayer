# MyPlayer: Laptop Transfer Plan (Phase 13 aur 14)

## Problem
Windows laptop aur Android phone ke beech files bhejna mushkil hai.

## Solution
Phone ek chhota web server chalayega. Laptop par sirf browser chahiye, koi software install nahi.

1. Phone par "Laptop se jodo" dabao.
2. Screen par address (`http://<phone-ip>:8080`) aur 6-digit PIN aayega.
3. Laptop browser mein address kholo, PIN daalo.
4. Phone par Allow dabao.
5. Files dono taraf bhejo.

**Network:** dono ek Wi-Fi par, ya laptop phone ke hotspot se juda. Internet ki zaroorat nahi.

## Status
- [x] Phase 1 se 12 ka code likha ja chuka hai
- [x] Pre-build fixes commit aur push
- [ ] Pehla build aur testing (Phase 13 se pehle karna hai)
- [ ] Phase 13
- [ ] Phase 14

## Phase 13: Server, PIN aur Laptop → Phone

### Files
| File | Kaam |
|---|---|
| `modules/transfer/android/.../WebModule.kt` (nayi) | HTTP server, PIN, upload |
| `modules/transfer/android/.../web/WebPage.kt` (nayi) | Browser wala page (HTML, CSS, JS) |
| `modules/transfer/web.ts` (nayi) | JavaScript bridge |
| `modules/transfer/expo-module.config.json` | WebModule register |
| `src/screens/LaptopScreen.tsx` (nayi) | Address, PIN, Allow, progress |
| `src/navigation/types.ts`, `RootNavigator.tsx` | `Laptop` route |
| `src/screens/HomeScreen.tsx` | "Laptop" card |

### Kaam
- [ ] Server port 8080 par (busy ho to agla port)
- [ ] 6-digit PIN, har session mein naya
- [ ] Phone par Allow / Reject
- [ ] Drag-and-drop, ek saath kai files
- [ ] Badi file seedha disk par likhni hai, memory mein nahi
- [ ] Phone par jagah check
- [ ] Files `Download/MyPlayer` mein
- [ ] Progress laptop aur phone dono par

### Phase 13 tab poora jab
- [ ] Chrome aur Edge se page khulta hai
- [ ] 2 GB se badi file sahi pahunchti hai aur chalti hai
- [ ] Galat PIN aur Reject dono par access nahi milta

## Phase 14: Phone → Laptop aur release updates

### Kaam
- [ ] Phone par files chuno, browser page par list dikhe
- [ ] Ek-ek file download
- [ ] Sirf chuni hui files dikhen, baaki storage nahi
- [ ] Privacy policy mein laptop transfer aur `http` wali baat
- [ ] About screen aur `app.json` mein version 1.1.0
- [ ] Play Console ke Data safety jawab dobara check

### Phase 14 tab poora jab
- [ ] Video, photo, PDF aur ZIP download hokar khulte hain
- [ ] Hindi ya space wale file naam sahi aate hain
- [ ] Screen se bahar jaate hi laptop ka access band

## Security rules
- 5 baar galat PIN par server band
- PIN ke baad random session cookie (`HttpOnly`, `SameSite=Strict`)
- Har request mein `Host` header phone ke address se match ho
- File naam se folder ke bahar likhna mumkin na ho
- Browser page par file naam escape karke dikhana
- Screen chhodne par ya 10 minute khaali rehne par server band

## Limits (pehla version)
- Connection `http` hai, encrypted nahi. Sirf apne Wi-Fi ya hotspot par use karna.
- Beech mein ruka transfer dobara shuru se chalega.
- Transfer ke time app ki Laptop screen khuli rakhni hogi.
- Poora folder bhejna nahi, sirf files.

## Baad mein (optional)
- Resume
- Folder upload
- QR se address kholna
- Text ya link copy-paste dono taraf

## Kaam karne ke rules
- Ek baar mein sirf ek phase
- Full copy-paste code ya exact find → replace, zip nahi
- Terminal commands PowerShell mein
