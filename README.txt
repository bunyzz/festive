Tree Greeting is a Next.js App Router web application that displays personalized Christmas tree cards. 

On load, `app/page.tsx` runs an embedded MicroPython WebAssembly script to generate a randomized ASCII tree rendered inside a iframe. 


Recipient names, sender names, and sign-offs are Base64URL-encoded in `lib/greeting.ts` and routed via `app/[...slug]/page.tsx`, with `components/name.tsx` prompting first-time visitors. 


share dialog in `components/share.tsx`, and looping music controls in `lib/audio.ts` and `components/audio-player.tsx`. 


To modify the program, edit `code` in `app/page.tsx` to change tree output, update `grettings` in `lib/greeting.ts` to add greetings, replace `public/audio.mp3`, or adjust styling in `app/globals.css`. 

Run `npm run dev` to test changes locally before deploying to github


---
I learnt about how micropython works and pyodile which was hard but fun to learn how you can run python on a webpage. it was a nice change of task compared to learning the specification and very intresting