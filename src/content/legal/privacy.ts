import type { LegalDocument } from "@/content/legal/types";

/**
 * Verbatim copy of the in-app Privacy Policy
 * (apps/mobile/src/features/settings/legalContent.ts, S131 - 29 December 2026).
 * Do not reword. Change the app first, then copy it here word for word.
 */
export const privacyPolicy: LegalDocument = {
  title: "AQVIK - Privacy Policy",
  summary: "What AQVIK collects, why, who sees it, how long it is kept, and your rights.",
  /** Privacy only; Terms and Delete Account keep siteConfig.legal.updated. */
  updated: "2026-12-29",
  sections: [
    {
      id: "who-we-are",
      heading: "1. Who we are",
      blocks: [
        {
          type: "paragraph",
          text: `AQVIK Personal OS ("AQVIK", "we", "us") is a personal finance application operated from India by its founder (the "Data Fiduciary" under the Digital Personal Data Protection Act, 2023). This policy covers the AQVIK mobile app and the website aqvik.com.`,
        },
        {
          type: "paragraph",
          text: `AQVIK is in closed beta. The short version: we collect what the app needs to work, we do not sell your data, we show no advertising, and we do not use your financial records to train AI models.`,
        },
      ],
    },
    {
      id: "information-you-give-us",
      heading: "2. Information you give us",
      blocks: [
        { type: "subheading", text: "Your account" },
        {
          type: "list",
          items: [
            `Name, email address and password. Passwords are stored only as a bcrypt hash; we cannot read them.`,
            `Mobile number — optional. You add it in your profile; it is not used to sign in and is not verified.`,
            `Preferred language, currency and time zone.`,
            `Country — set to India for every account today; we do not ask for it.`,
          ],
        },
        { type: "subheading", text: "Your financial records" },
        {
          type: "list",
          items: [
            `Transactions, accounts, categories, budgets and goals.`,
            `Bills and subscriptions, including due dates and amounts (for example rent, insurance premiums, vehicle tax or PUC).`,
            `Investments, loans you give or take, and group expenses you split.`,
            `Notes you write on any of these.`,
          ],
        },
        {
          type: "paragraph",
          text: `We treat your financial records as sensitive personal data.`,
        },
        { type: "subheading", text: "Your shop, business or transport work" },
        {
          type: "paragraph",
          text: `If you use AQVIK for a shop or a transport business, you may also record: customers, suppliers, drivers and staff (names, and phone numbers if you add them), credit given and received, trips, rates and materials, items you sell with their prices, barcodes, batches and expiry dates, your business details for bills (name, address, GSTIN, bank details, UPI ID), invoices and other bills you make, photos of bills or challans, and customer rewards.`,
        },
        {
          type: "paragraph",
          text: `Customers, drivers and staff you add, and the entries linked to them, are stored in your account on our servers so they work across your devices. Your profiles (Personal, Student, Freelance, Shop, Transport and so on), business details, items and stock, vehicles, trips, monthly vehicle contracts, client work (jobs, fees, due dates and TDS), job cards, purchases from suppliers, staff attendance, month budget settings, saved bills, staff and rewards are also kept in your account on our servers, per profile, so they survive a lost phone and can be opened when you sign in on aqvik.com. Bill and receipt photos up to 6 MB are kept there too; bigger photos, the owner PIN and profile PINs stay only on your phone. When your account is signed in on a phone or browser it has not used before, we email you so you can act if it was not you. If you give your CA or accountant access to a business profile (CA access), the person who signs in to AQVIK with the email or mobile number you entered, verified, can read that profile's entries, account and category names, and business files on aqvik.com until you remove the access; they cannot change anything, and your personal profile and other businesses are never shared. We keep the email or mobile you entered for that access and when it was last opened. When you sign in on aqvik.com, the website keeps your session in two secure cookies that page scripts cannot read; signing out removes them.`,
        },
        {
          type: "paragraph",
          text: `If a transport business connects a driver (Driver's own app), that driver and the owner share one account. The owner sees what the driver writes there - the kind, amount, date, note, litres, meter reading, the name of a customer he left goods with or was paid by, the goods, and the photo of the bill or slip - and when the driver last opened the page. The driver sees only his own trips (number, places, date and vehicle) and the money with him; never the freight agreed with the customer, the customer, the profit or other drivers. Nothing a driver writes enters the owner's records until the owner says it is right. Either can end the connection at any time. A driver can join with a one-time code from the owner and needs no email or password; we then keep only the name the owner gave him.`,
        },
        { type: "subheading", text: "Information about other people" },
        {
          type: "paragraph",
          text: `When you record money you lend, borrow or split, or add a customer, supplier, driver or staff member, you may enter another person's name and phone number, and when you invite someone to a loan agreement or a group you enter their email address. We use this only to provide the feature you asked for, and we never contact these people ourselves. When you send a payment reminder or a rate list on WhatsApp, it is sent from your own WhatsApp, by you. Please only enter details of people who would expect you to keep them — see our Terms.`,
        },
        { type: "subheading", text: "Your conversations with the AI assistant" },
        {
          type: "paragraph",
          text: `Messages you send to the assistant and its replies are stored in your account so you can see your conversation history. AQVIK may offer to remember a preference or fact about you; it is saved only if you approve it, and you can view or delete saved memories in the app.`,
        },
      ],
    },
    {
      id: "information-from-our-website",
      heading: "3. Information from our website",
      blocks: [
        {
          type: "paragraph",
          text: `You can sign in to your AQVIK account on aqvik.com to see and write the same records as in the app; section 2 applies there too. To keep you signed in, the website sets three cookies of its own in your browser: two for your sign-in, which last up to 30 days and are removed when you sign out, and one that marks the browser as a device on your account, which lasts up to a year. They are used for nothing else, and aqvik.com uses no advertising or tracking cookies.`,
        },
        {
          type: "paragraph",
          text: `Without signing in, the website collects personal information only when you choose to send it:`,
        },
        {
          type: "list",
          items: [
            `Beta tester request: the details you enter on the form, such as your name and email, used only to add you to the closed test on Google Play and to contact you about it.`,
            `Messages you send to support@aqvik.com or through the contact page.`,
            `If you use the WhatsApp link, your conversation happens on WhatsApp and is governed by WhatsApp's privacy policy; we see your number and what you write.`,
          ],
        },
        {
          type: "paragraph",
          text: `The website is hosted on Vercel. We use Vercel Web Analytics to count page visits in aggregate - which pages are visited, the referring site, and the visitor's country, device type and browser. It also counts a few named actions in our tools, such as that a money review was shown, a statement file was chosen or a review was saved. These counts carry no amounts, names, descriptions, file contents or anything you typed. Analytics does not use cookies and does not identify you.`,
        },
        {
          type: "paragraph",
          text: `Our tools run in your browser. Files you open in the Bank Statement Analyzer are read on your device and are never uploaded to us or anyone else, and passwords you enter to open them are used only on your device and not stored. If you choose "Save this review on this device", the monthly totals, category totals and names of your regular payments are kept in your browser's local storage on that device only, so that next month's review can show what changed. They are never sent to us. You can remove them with "Delete saved months" in the tool or by clearing this site's data in your browser. The monthly reminder is a calendar file created on your device; we do not receive your email address or calendar.`,
        },
      ],
    },
    {
      id: "information-collected-automatically",
      heading: "4. Information collected automatically",
      blocks: [
        {
          type: "list",
          items: [
            `Device details: device name or model, platform (Android or iOS) and app version.`,
            `An installation identifier, created when the app is installed, used to keep your data in sync across your own devices.`,
            `A push-notification token, used only to deliver notifications to that device.`,
            `Our hosting provider's standard request logs, which may include IP address and timing, kept for a short period for security and fault-finding.`,
          ],
        },
        { type: "subheading", text: "What we do not collect" },
        {
          type: "list",
          items: [
            `We do not read your SMS, your contacts, your precise location, or other apps.`,
            `The microphone is used only on the "entry by talking" page and on a driver's "Write by speaking" page, while they wait for your answer, and only if you allow it. Your phone's speech service (on most Android phones, Google's) turns the sound into words, on the phone itself where the phone can. AQVIK receives only the words; it keeps no recording and sends no sound to its own servers. On the website, the browser's own speech service does this (Google's in Chrome, Microsoft's in Edge): the sound goes from your browser to that service, not to AQVIK.`,
            `The camera is used only when you choose to scan a barcode or take a photo of a bill. Barcodes are read on your phone. Photos up to 6 MB are kept in your account so they survive a lost phone; bigger ones stay on your phone.`,
            `We do not currently use any third-party analytics or crash-reporting service in the app. The website uses Vercel Web Analytics, as described in section 3. If we add any other service, we will update this policy before it goes live.`,
          ],
        },
        { type: "subheading", text: "Error records" },
        {
          type: "paragraph",
          text: `When something fails on our servers, or the app itself stops or cannot open a page, we record the error: what failed, where in the app, when, the app version and platform, and the id of the account involved, so it can be investigated. The app takes numbers, quoted words and email addresses out of the error message before sending it, and it goes only to our own servers. These records are deleted when you delete your account.`,
        },
      ],
    },
    {
      id: "features-that-involve-other-people",
      heading: "5. Features that involve other people",
      blocks: [
        {
          type: "paragraph",
          text: `Some features exist to share a record between two or more people. When you use them, the other people involved can see the parts of your information that the feature needs.`,
        },
        {
          type: "list",
          items: [
            `Loan agreements: the other party sees your name, the amount, the terms, the repayment history and the status of the agreement.`,
            `Shared ledger: both parties see every entry either of them writes, confirms or disputes on that agreement.`,
            `Groups and splits: members of a group see its name, its members, and the expenses and settlements recorded in it.`,
            `Invitations: when you invite someone by email, we never tell you whether that email belongs to an AQVIK account. If it does, that person is notified of the invitation with your name and the group or agreement name.`,
          ],
        },
        {
          type: "paragraph",
          text: `Anything shared this way is also part of the other person's records. See section 12 for what that means when an account is deleted.`,
        },
      ],
    },
    {
      id: "notifications",
      heading: "6. Notifications",
      blocks: [
        {
          type: "paragraph",
          text: `If you allow notifications, AQVIK sends reminders and alerts — for example a bill coming due, a loan proposal, or a shared-ledger entry awaiting your confirmation. Notifications are delivered through Expo's push service and Google Firebase Cloud Messaging.`,
        },
        {
          type: "paragraph",
          text: `Notifications can include a person's name and an amount of money. They may appear on your lock screen, where anyone holding your phone can read them. You can turn notifications off in the app or in your device settings.`,
        },
      ],
    },
    {
      id: "device-permissions",
      heading: "7. Device permissions",
      blocks: [
        {
          type: "paragraph",
          text: `The app can ask for three permissions, each only when you first use the feature that needs it: notifications, the camera (to scan barcodes or photograph a bill), and the microphone (to hear your answer when you make an entry by talking). It does not use contacts, location or SMS. You can refuse or withdraw any of them in your device settings; the rest of the app keeps working, and an entry by talking then uses the microphone key of your keyboard. The website asks your browser for the microphone only when you make an entry by talking.`,
        },
        {
          type: "paragraph",
          text: `Some older versions of Android may also list a storage permission that the app does not use.`,
        },
      ],
    },
    {
      id: "data-on-your-device-and-exports",
      heading: "8. Data on your device and exports",
      blocks: [
        {
          type: "paragraph",
          text: `AQVIK works offline. A copy of your records is stored on your phone in the app's private storage and synchronised with our servers when you are online. This copy is not separately encrypted by AQVIK, so protecting your phone with a screen lock matters. When you delete your account in the app, this phone's copy is deleted too.`,
        },
        {
          type: "paragraph",
          text: `Monthly statements (CSV and PDF) are created entirely on your phone. We never receive them. When you share one, it goes only where you choose to send it.`,
        },
        {
          type: "paragraph",
          text: `"Share AQVIK with a friend" opens your phone's share sheet with a message and an install link. We do not learn who you share it with.`,
        },
      ],
    },
    {
      id: "how-ai-features-use-your-data",
      heading: "9. How AI features use your data",
      blocks: [
        {
          type: "paragraph",
          text: `The AI assistant answers questions about your own records. To do that, the relevant part of your question and records is sent to our AI model provider, Groq, Inc., which processes it in the United States to produce a reply.`,
        },
        {
          type: "list",
          items: [
            `Only the data needed to answer the question in front of it is sent.`,
            `Your records are not used by us, or by our provider under its terms with us, to train AI models.`,
            `The assistant can suggest an entry, but nothing is saved, changed or deleted unless you confirm it.`,
            `AI replies can be wrong. They are information, not financial advice.`,
            `You can report any AI reply from inside the app. A report sends us your reason, any note you add and the text of that reply, so we can review it; it is deleted with your account.`,
          ],
        },
      ],
    },
    {
      id: "why-we-use-your-information",
      heading: "10. Why we use your information",
      blocks: [
        {
          type: "list",
          items: [
            `To provide the app: store, sync and show your records, and run the features you use.`,
            `To keep accounts secure: authentication, rate limiting and abuse prevention.`,
            `To send the notifications you have turned on.`,
            `To answer you when you contact us.`,
            `To fix faults and understand, in aggregate, how the app is used.`,
            `To comply with the law.`,
          ],
        },
        {
          type: "paragraph",
          text: `We process your personal data on the basis of your consent, given when you create an account (we record the date and which version of this policy and our Terms you agreed to) and when you turn on optional features, and for the legitimate uses permitted by the Digital Personal Data Protection Act, 2023. We do not use your data for advertising and we do not sell it.`,
        },
      ],
    },
    {
      id: "who-we-share-it-with",
      heading: "11. Who we share it with",
      blocks: [
        {
          type: "paragraph",
          text: `We share personal data only with service providers that run parts of AQVIK for us, under contract, and only for that purpose. Today these are:`,
        },
        {
          type: "list",
          items: [
            `Railway — application hosting and database.`,
            `Vercel — website hosting and aggregate website analytics.`,
            `Brevo — transactional email (for example sign-up and password emails).`,
            `Expo and Google (Firebase Cloud Messaging) — delivery of push notifications.`,
            `Groq, Inc. (United States) — processing AI assistant requests.`,
            `Google Play — app distribution and, if we introduce paid features, billing.`,
          ],
        },
        {
          type: "paragraph",
          text: `We may also disclose information to the other people involved in a shared feature you use (section 5), when required by law or a valid legal order, or to protect the safety of users. If AQVIK is merged or acquired, we will tell you before your data becomes subject to a different policy.`,
        },
      ],
    },
    {
      id: "retention-and-deletion",
      heading: "12. How long we keep it, and deletion",
      blocks: [
        {
          type: "paragraph",
          text: `We keep your data while your account is active.`,
        },
        {
          type: "paragraph",
          text: `You can delete your account in two ways. In the app: Settings under Danger Zone, then Delete account, confirmed with your password - deletion happens straight away, in a single operation. By email: write to support@aqvik.com from your registered address with the subject "Delete my account"; we verify it and delete within 30 days, and confirm by email.`,
        },
        {
          type: "paragraph",
          text: `Deletion removes your profile, financial records, AI conversations and saved memories, reports and feedback you sent, devices and notification tokens, error records linked to you, and your settings. When you delete in the app, everything AQVIK stored on that phone for your account is removed as well; on any other phone it is removed when you uninstall the app. There are four exceptions:`,
        },
        {
          type: "list",
          items: [
            `Records that also belong to someone else. An active loan agreement is part of the other party's financial history, so it is not destroyed when one party deletes their account.`,
            `Entries a driver sent to an owner. They are also the owner's record of his own money, so they stay with the owner when the driver deletes his account, and are deleted with the owner's account. A driver who joined with a code deletes his account on his own page, without a password.`,
            `The audit log. It records actions and ids - for example that an account was deleted, and when - and never the content of your records. It is currently kept without a fixed end date so the history of actions on the system stays intact.`,
            `Backups held by our hosting provider, from which deleted data ages out on the provider's schedule.`,
          ],
        },
        {
          type: "paragraph",
          text: `We may also keep information where a law requires us to.`,
        },
      ],
    },
    {
      id: "security",
      heading: "13. Security",
      blocks: [
        {
          type: "list",
          items: [
            `Data is encrypted in transit using TLS.`,
            `Data stored on our servers is protected by our hosting provider's encryption and access controls.`,
            `Passwords are hashed; each device is registered to your account and can be removed from Settings.`,
            `Repeated failed sign-in attempts are rate limited, and an account is locked for a while after several wrong passwords.`,
            `Finishing a sign-up or a password reset needs the code sent to your email.`,
            `In shop staff mode, the owner PIN is locked for a while after several wrong tries.`,
            `Money is stored as exact whole numbers of paise, and financial history is append-only so changes stay auditable.`,
          ],
        },
        {
          type: "paragraph",
          text: `No system is perfectly secure. If a personal data breach occurs, we will inform affected users and the Data Protection Board of India as the law requires, and report cyber security incidents to CERT-In as required under the Information Technology Act, 2000.`,
        },
      ],
    },
    {
      id: "your-rights",
      heading: "14. Your rights",
      blocks: [
        {
          type: "paragraph",
          text: `Under the Digital Personal Data Protection Act, 2023 you have the right to:`,
        },
        {
          type: "list",
          items: [
            `get a summary of the personal data we hold about you and how it is used;`,
            `have inaccurate or incomplete data corrected and updated;`,
            `have your data erased, subject to section 12;`,
            `withdraw consent — for example by turning off notifications or deleting your account;`,
            `nominate another person to exercise your rights if you die or become incapable;`,
            `have your grievances addressed by us, and then, if unresolved, to complain to the Data Protection Board of India.`,
          ],
        },
        {
          type: "paragraph",
          text: `You can also export your records yourself from Settings under Data. To exercise any right, write to support@aqvik.com. We will ask you to confirm the request comes from the account holder and will respond within 30 days.`,
        },
      ],
    },
    {
      id: "children",
      heading: "15. Children",
      blocks: [
        {
          type: "paragraph",
          text: `AQVIK is only for people aged 18 or over, and we ask you to confirm this when you sign up. We do not knowingly process the personal data of children. If you believe a child has created an account, write to support@aqvik.com and we will delete it.`,
        },
      ],
    },
    {
      id: "where-your-data-is-processed",
      heading: "16. Where your data is processed",
      blocks: [
        {
          type: "paragraph",
          text: `Our service providers may store or process data outside India, including in the regions where our hosting provider operates and, for AI assistant requests, in the United States. We only transfer data to countries that are not restricted by the Government of India under the Digital Personal Data Protection Act, 2023.`,
        },
      ],
    },
    {
      id: "google-play",
      heading: "17. Google Play",
      blocks: [
        {
          type: "paragraph",
          text: `AQVIK is distributed through Google Play and follows its User Data and Financial Services policies. Our Play Store Data Safety declaration matches this policy, and account deletion is available both in the app and on our website.`,
        },
      ],
    },
    {
      id: "changes",
      heading: "18. Changes to this policy",
      blocks: [
        {
          type: "paragraph",
          text: `When we change this policy we update the date at the top. For material changes we tell you in the app before they take effect.`,
        },
      ],
    },
    {
      id: "contact",
      heading: "19. Contact and grievance officer",
      blocks: [
        {
          type: "paragraph",
          text: `Grievance Officer: Prakash Raj, founder of AQVIK. Email: support@aqvik.com.`,
        },
        {
          type: "paragraph",
          text: `We acknowledge grievances promptly and aim to resolve them within 30 days.`,
        },
      ],
    },
  ],
};
