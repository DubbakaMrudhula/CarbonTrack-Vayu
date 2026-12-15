import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import LEGAL from '../utils/legal';

export default function PrivacyPage() {
  const { t, i18n } = useTranslation();
  useEffect(() => {
    document.title = 'Privacy Policy | Vayu';
  }, []);
  return (
    <article>
      {i18n.language !== 'en' && (
        <p className="legal-review-notice">{t('common.englishOnlyNotice')}</p>
      )}
      <h1>Privacy Policy</h1>

      <p className="legal-review-notice">
        <strong>Note:</strong> This policy has not been reviewed by a lawyer.
        It does not claim compliance with the Digital Personal Data Protection Act, 2023 (DPDP Act)
        or any other law. The operator should obtain legal advice before making this service available to the public.
      </p>

      <p>
        <strong>Effective date:</strong> {LEGAL.EFFECTIVE_DATE}<br />
        <strong>Operator:</strong> {LEGAL.OPERATOR_NAME}<br />
        <strong>Contact:</strong> {LEGAL.CONTACT_EMAIL}
      </p>

      <h2>1. What this service does</h2>
      <p>
        Vayu is a personal carbon footprint tracker. You log daily activities
        (transportation, electricity, food, shopping) and the service calculates estimated
        CO2 equivalent emissions using published emission factors. All estimates are
        approximations based on published data and are not certified by any government
        body or scientific institution.
      </p>

      <h2>2. Data we collect and store</h2>
      <ul>
        <li>Your name and email address (provided at registration)</li>
        <li>A hashed copy of your password (the original password is never stored)</li>
        <li>Your account preferences: country, region, currency, diet type, primary transport mode, household size, focus categories, weekly target</li>
        <li>Activity logs you create: category, activity type, quantity, unit, date, notes, and the calculated CO2e value</li>
        <li>Recurring routines you configure, which are stored in your account; routine entries are added automatically only when you turn on automatic logging</li>
        <li>Activities logged while offline stay in your browser storage on this device until they are sent to the server</li>
        <li>Your chosen interface language is stored locally in your browser</li>
        <li>Monthly PDF reports are generated on request and are not stored on the server</li>
        <li>Optional time of day (HH:MM) recorded on activity entries</li>
        <li>Baseline quiz answers and calculated daily estimates, stored until you remove them</li>
        <li>Weekly challenge participation, progress counts, and earned challenge badges</li>
        <li>Vayu Wrapped summaries are computed on request; any share card PNG is rendered locally in your browser and never uploaded to the server</li>
        <li>Voice input uses your browser's speech service, which may send audio to that provider; Vayu receives only the recognised text and never records or stores audio</li>
        <li>The public Guess the footprint game stores your best score in your browser storage only</li>
        <li>Trip Map searches and route distances are fetched on request without saving searched places, coordinates, or routes in your account or browser storage; enabling optional interactive map tiles stores only your consent choice under vayu.maptiles in browser storage</li>
        <li>Timestamps of when records were created or updated</li>
      </ul>
      <p>We do not collect any information about your device, browser, or location beyond what you explicitly provide.</p>

      <h2>3. How we use your data</h2>
      <ul>
        <li>To authenticate you and keep your session active</li>
        <li>To calculate and display your carbon footprint estimates</li>
        <li>To show you a summary of your logged activities, trends, and logging consistency</li>
        <li>To evaluate your progress against self-configured reduction goals and platform milestones</li>
        <li>To generate contextual tips and alternative activity recommendations</li>
      </ul>
      <p>We do not use your data for advertising, profiling, or any purpose beyond providing the service you signed up for.</p>

      <h2>4. Analytics, recommendations, and platform benchmarking</h2>
      <p>
        Vayu processes your activity entries to produce rolling footprint aggregates, streak tracking,
        and goal pacing metrics. Contextual tips and potential savings are generated automatically using
        your logged volume and published emission factor ratios.
      </p>
      <p>
        Platform benchmarks compare your daily average emissions against cohort averages across active platform members.
        All benchmarking computations use aggregated, fully anonymized activity figures. A cohort must contain at least
        10 active members before benchmark averages are produced. Individual logs, names, and notes are never revealed,
        shared, or displayed to other members.
      </p>

      <h2>5. Administrator visibility and audit logging</h2>
      <p>
        Platform administrators can see your account name, email address, account status,
        registration date, and platform aggregate usage totals.
      </p>
      <p>
        Administrators cannot see your individual activity entries, notes, or personal preferences.
        Administrator actions on accounts, emission factors, community moderation, and organizations are recorded in an audit log.
      </p>

      <h2>5A. Community profiles, leaderboards, and organizations</h2>
      <p>
        If you choose a community username and opt into the leaderboard, other signed in users can see your
        username, rank, average emissions per logged day, days logged, strengths, and (if you enable them)
        badges and coarse category habit summaries. Your real name, email address, and individual activity
        entries are never shown in any community view. You can opt out at any time from Settings, and your
        public profile disappears from all leaderboard responses immediately. Administrators can hide a
        community profile or reset a username for policy compliance, and both actions are recorded.
      </p>
      <p>
        Community statistics and weekly community challenge counts use aggregated cohort metrics and appear
        only when at least the minimum required number of active participants takes part.
      </p>
      <p>
        Joining an organization is voluntary and uses an invite code. When you consent and share data with an
        organization, designated organization managers can view your chosen display name, monthly emissions
        totals by category, and monthly days logged starting strictly from the date you joined. Individual
        activity entries, notes, timestamps, and goals are never shared. You may stop sharing or leave an
        organization at any time without deleting your account data.
      </p>
      <p>
        Friend Crews are opt-in and use a per-crew nickname instead of your real name or email address.
        Only aggregate weekly totals, per-member daily averages, and challenge completion counts are shown
        to crew members, and only when at least 3 members in the crew have sharing enabled. No member's
        individual totals or entries are ever returned. You can turn off sharing or leave a crew at any time.
      </p>

      <h2>6. Third-party services and analytics</h2>
      <p>
        This service does not use any third-party analytics tools (such as Google Analytics),
        advertising networks, or tracking pixels. When you use Trip Map place search or routing, the server forwards only your explicit query or coordinates to the configured geocoding or routing provider without your account identity. When you consent to load interactive map tiles, your browser fetches map tiles directly from the configured OpenStreetMap tile provider.
      </p>
      <p>
        When you choose to use Ask Vayu (AI Eco-Coach) or Photo Scan, your question (or uploaded image) along with summarized category/monthly emission totals from your account is sent via the backend to the configured AI provider (Google Gemini) strictly to generate your response.
      </p>

      <h2>7. Authentication tokens</h2>
      <p>
        When you sign in, a JSON Web Token (JWT) is issued and stored in your browser's
        localStorage. This token is sent with each request to authenticate you.
        It expires after one hour. If your session expires, you will be asked to sign in again.
        Clearing your browser's localStorage will sign you out.
      </p>

      <h2>8. Data retention</h2>
      <p>
        Your data is kept for as long as your account exists. If you delete your account,
        all associated data (including your name, email address, hashed password, preferences,
        and all activity logs) is permanently deleted. Deletion is immediate and cannot be undone.
      </p>

      <h2>9. Your rights and withdrawing consent</h2>
      <p>
        You may update your name and preferences at any time from the Profile page.
        You may delete your account at any time from the Settings page.
        Deleting your account constitutes withdrawing your consent for us to process your data.
      </p>
      <p>
        Under applicable Indian data protection law, including the Digital Personal Data Protection Act, 2023,
        you may have additional rights. For enquiries, contact: {LEGAL.GRIEVANCE_CONTACT}.
      </p>

      <h2>10. Data security</h2>
      <p>
        Passwords are hashed using BCrypt before storage. Data is transmitted over HTTPS in production.
        We apply reasonable technical and organisational measures to protect your data,
        but no system is completely secure. Use a strong, unique password for your account.
      </p>

      <h2>11. Children</h2>
      <p>
        This service is not intended for children under 18 years of age. Do not create an account
        if you are under 18.
      </p>

      <h2>12. Changes to this policy</h2>
      <p>
        If we make material changes to this policy, we will update the effective date above.
        Continued use of the service after changes are posted constitutes acceptance of the revised policy.
      </p>

      <h2>13. Governing law and jurisdiction</h2>
      <p>
        This policy is governed by the laws of {LEGAL.GOVERNING_LAW}.
        Disputes will be subject to the exclusive jurisdiction of {LEGAL.JURISDICTION}.
      </p>

      <h2>14. Contact</h2>
      <p>
        For privacy-related enquiries or to exercise your rights, contact:{' '}
        {LEGAL.CONTACT_EMAIL}.
      </p>

      <hr />
      <p className="legal-footer-note">
        <Link to="/terms">Terms of Service</Link>
      </p>
    </article>
  );
}

