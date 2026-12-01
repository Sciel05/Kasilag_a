# Open the redesigned Kasilag

1. Extract the ZIP to a new folder.
2. Open the Kasilag folder in VS Code.
3. Open Terminal → New Terminal.
4. Run npm ci.
5. Run npm run web for the browser, or npm start for the Expo development server.

The seven-course content pack is included in src/content. Study and Practice both display course cards. Open a course to pick a topic.

Study includes reading, worked-example stages and recall cards. Practice includes diagram panels, written responses, hints and revealable solution stages. The three beam calculation questions accept numeric answers and check tolerances. Other content questions use self-check comparison.

The learning screens use centered desktop layouts, larger text and a warm neutral background with rose actions. Small screens use stacked panels. Existing Study folder tools and other practice modes remain accessible below the course library.

The browser flashcard formula display uses a readable text fallback. Native flashcards continue using the existing WebView renderer. Test-answer shortcuts were removed from the original solver.

The uploaded app’s services use in-memory demonstration data. The new content sessions also reset on closing. Durable progress storage and linking all new course sessions to the existing daily tracker still need implementation.

Validation completed before delivery is listed in the assistant message. Browser screenshots and physical-device testing were unavailable in the build environment.
