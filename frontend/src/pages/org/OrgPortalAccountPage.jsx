import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import useAuth from '../../hooks/useAuth';
import orgPortalService from '../../api/orgPortalService';
import userService from '../../api/userService';
import PageHeader from '../../components/common/PageHeader';
import InputField from '../../components/common/InputField';
import Button from '../../components/common/Button';
import Alert from '../../components/common/Alert';
import { validateEmail, validatePassword } from '../../utils/validators';

export default function OrgPortalAccountPage() {
  const { t } = useTranslation();
  const { user, updateUserSummary } = useAuth();

  const [orgName, setOrgName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPerson, setContactPerson] = useState(user?.name || '');
  const [savingOrg, setSavingOrg] = useState(false);
  const [orgMsg, setOrgMsg] = useState('');
  const [orgError, setOrgError] = useState('');

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwErrors, setPwErrors] = useState({});
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  const [verification, setVerification] = useState(null);
  const [docFiles, setDocFiles] = useState([]);
  const [docNotes, setDocNotes] = useState('');
  const [docMsg, setDocMsg] = useState('');
  const [docErr, setDocErr] = useState('');
  const [uploadingDoc, setUploadingDoc] = useState(false);

  useEffect(() => {
    document.title = `${t('orgPortal.accountTitle')} | Vayu`;
    orgPortalService.getSummary()
      .then((res) => {
        if (res) {
          setOrgName(res.orgName || '');
          setContactEmail(res.contactEmail || user?.email || '');
          setVerification({
            verificationStatus: res.verificationStatus || 'UNSUBMITTED',
            documentName: res.verificationDocName || '',
            reviewNote: res.verificationReviewNote || ''
          });
        }
      })
      .catch(() => {});
    orgPortalService.getVerification()
      .then((v) => {
        if (v) {
          setVerification(v);
          if (v.notes) setDocNotes(v.notes);
        }
      })
      .catch(() => {});
  }, [t, user?.email]);

  async function handleSaveOrg(e) {
    e.preventDefault();
    setOrgMsg('');
    setOrgError('');
    if (!orgName.trim() || orgName.trim().length < 2 || orgName.trim().length > 80) {
      setOrgError('Organization name must be between 2 and 80 characters.');
      return;
    }
    const emailErr = validateEmail(contactEmail);
    if (emailErr) {
      setOrgError(emailErr);
      return;
    }
    setSavingOrg(true);
    try {
      await orgPortalService.updateSummary({
        orgName: orgName.trim(),
        contactEmail: contactEmail.trim().toLowerCase()
      });
      if (contactPerson.trim() && contactPerson.trim() !== user?.name) {
        const updatedProfile = await userService.updateProfile({ name: contactPerson.trim() });
        updateUserSummary({
          id: updatedProfile.id,
          name: updatedProfile.name,
          email: updatedProfile.email,
          role: updatedProfile.role
        });
      }
      setOrgMsg(t('orgPortal.accountSaved'));
    } catch (err) {
      setOrgError(err?.message || t('errors.generic'));
    } finally {
      setSavingOrg(false);
    }
  }

  async function handleChangePw(e) {
    e.preventDefault();
    setPwMsg('');
    setPwErr('');
    const errs = {};
    if (!pwForm.currentPassword) errs.currentPassword = 'Current password is required.';
    const newErr = validatePassword(pwForm.newPassword);
    if (newErr) errs.newPassword = newErr;
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      errs.confirmPassword = 'Passwords do not match.';
    }
    if (Object.keys(errs).length > 0) {
      setPwErrors(errs);
      return;
    }
    setPwErrors({});
    setSavingPw(true);
    try {
      await userService.changePassword({
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword
      });
      setPwMsg(t('orgPortal.passwordChanged'));
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setPwErr(err?.message || t('errors.generic'));
    } finally {
      setSavingPw(false);
    }
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read the selected file.'));
      reader.readAsDataURL(file);
    });
  }

  function handleFileSelection(e) {
    const picked = Array.from(e.target.files || []);
    if (picked.length === 0) return;
    setDocErr('');
    setDocFiles((prev) => {
      const merged = [...prev];
      for (const file of picked) {
        if (!merged.some((f) => f.name === file.name && f.size === file.size)) {
          merged.push(file);
        }
      }
      if (merged.length > 10) {
        setDocErr('You can upload up to 10 verification documents at once.');
        return merged.slice(0, 10);
      }
      return merged;
    });
    e.target.value = '';
  }

  function removeSelectedFile(index) {
    setDocFiles((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmitVerification(e) {
    e.preventDefault();
    setDocMsg('');
    setDocErr('');
    if (!docFiles || docFiles.length === 0) {
      setDocErr('Please select at least one PDF, PNG, JPG, or WEBP verification document.');
      return;
    }
    if (docFiles.length > 10) {
      setDocErr('You can upload at most 10 verification documents at once.');
      return;
    }
    const oversized = docFiles.find((f) => f.size > 4 * 1024 * 1024);
    if (oversized) {
      setDocErr(`Document "${oversized.name}" exceeds the 4 MB size limit.`);
      return;
    }
    setUploadingDoc(true);
    try {
      const documents = await Promise.all(
        docFiles.map(async (file) => ({
          documentName: file.name,
          documentType: file.type || 'application/octet-stream',
          documentDataUrl: await readFileAsDataUrl(file)
        }))
      );
      const updated = await orgPortalService.submitVerification({
        documents,
        notes: docNotes.trim()
      });
      setVerification(updated);
      setDocFiles([]);
      setDocMsg(`Submitted ${documents.length} verification document${documents.length > 1 ? 's' : ''} for Admin review.`);
    } catch (err) {
      setDocErr(err?.message || 'Failed to upload verification documents.');
    } finally {
      setUploadingDoc(false);
    }
  }

  return (
    <div className="page-container">
      <PageHeader
        title={t('orgPortal.accountTitle')}
        description={t('orgPortal.accountSubtitle')}
      />

      <div className="two-col-sections">
        <section className="studio-panel" style={{ padding: '20px' }}>
          <h2 className="section-title" style={{ marginBottom: '14px' }}>{t('orgPortal.detailsHeading')}</h2>
          {orgError && <Alert variant="danger">{orgError}</Alert>}
          {orgMsg && <Alert variant="success">{orgMsg}</Alert>}
          <form onSubmit={handleSaveOrg} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <InputField
              id="org-account-name"
              label={t('orgPortal.orgNameLabel')}
              type="text"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              required
            />
            <InputField
              id="org-account-contact"
              label={t('orgPortal.contactPersonLabel')}
              type="text"
              value={contactPerson}
              onChange={(e) => setContactPerson(e.target.value)}
            />
            <InputField
              id="org-account-email"
              label={t('orgPortal.contactEmailLabel')}
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              required
            />
            <div>
              <Button type="submit" variant="primary" loading={savingOrg}>
                {t('common.save', 'Save')}
              </Button>
            </div>
          </form>
        </section>

        <section className="studio-panel" style={{ padding: '20px' }}>
          <h2 className="section-title" style={{ marginBottom: '14px' }}>{t('orgPortal.passwordHeading')}</h2>
          {pwErr && <Alert variant="danger">{pwErr}</Alert>}
          {pwMsg && <Alert variant="success">{pwMsg}</Alert>}
          <form onSubmit={handleChangePw} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <InputField
              id="org-current-pw"
              label={t('orgPortal.currentPassword')}
              type="password"
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, currentPassword: e.target.value }))}
              error={pwErrors.currentPassword}
              required
            />
            <InputField
              id="org-new-pw"
              label={t('orgPortal.newPassword')}
              type="password"
              value={pwForm.newPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
              error={pwErrors.newPassword}
              required
            />
            <InputField
              id="org-confirm-pw"
              label={t('orgPortal.confirmPassword')}
              type="password"
              value={pwForm.confirmPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, confirmPassword: e.target.value }))}
              error={pwErrors.confirmPassword}
              required
            />
            <div>
              <Button type="submit" variant="primary" loading={savingPw}>
                {t('orgPortal.changePasswordBtn')}
              </Button>
            </div>
          </form>
        </section>
      </div>

      <section className="studio-panel" style={{ padding: '20px', marginTop: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
          <div>
            <h2 className="section-title" style={{ margin: 0 }}>Organization Verification</h2>
            <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--color-text-muted)' }}>
              Upload an official registration certificate, tax ID, or incorporation document for Vayu Admin verification.
            </p>
          </div>
          <span
            style={{
              fontSize: '12px',
              fontWeight: 700,
              padding: '4px 10px',
              borderRadius: '999px',
              border: '1px solid var(--color-border-strong)'
            }}
          >
            Status: {verification?.verificationStatus || 'UNSUBMITTED'}
          </span>
        </div>

        {docErr && <Alert variant="danger">{docErr}</Alert>}
        {docMsg && <Alert variant="success">{docMsg}</Alert>}
        {verification?.reviewNote && (
          <Alert variant={verification.verificationStatus === 'VERIFIED' ? 'success' : 'warning'}>
            <strong>Admin Review Note:</strong> {verification.reviewNote}
          </Alert>
        )}
        {verification?.verificationStatus === 'REJECTED' && (
          <Alert variant="warning">
            Your previous submission was rejected. Upload updated verification documents below to re-submit for Admin review.
          </Alert>
        )}
        {Array.isArray(verification?.documents) && verification.documents.length > 0 ? (
          <div style={{ fontSize: '12.5px', color: 'var(--color-text-muted)', marginBottom: '10px' }}>
            <div>Latest submitted files ({verification.documents.length}):</div>
            <ul style={{ margin: '4px 0 0 18px', padding: 0 }}>
              {verification.documents.map((doc, idx) => (
                <li key={doc.id || `${doc.documentName}-${idx}`}>
                  <strong>{doc.documentName}</strong>
                </li>
              ))}
            </ul>
          </div>
        ) : verification?.documentName ? (
          <p style={{ fontSize: '12.5px', color: 'var(--color-text-muted)', marginTop: 0 }}>
            Latest uploaded file: <strong>{verification.documentName}</strong>
          </p>
        ) : null}

        <form onSubmit={handleSubmitVerification} style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxWidth: '560px' }}>
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" htmlFor="org-verification-file">Verification Documents (PDF, PNG, JPG, max 4 MB each, up to 10 files)</label>
            <input
              id="org-verification-file"
              type="file"
              multiple
              accept=".pdf,image/png,image/jpeg,image/webp"
              className="form-input"
              onChange={handleFileSelection}
            />
            {docFiles.length > 0 && (
              <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0 0 0', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {docFiles.map((file, idx) => (
                  <li
                    key={`${file.name}-${file.size}-${idx}`}
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 10px', border: '1px solid var(--color-border)', borderRadius: '6px', fontSize: '12.5px' }}
                  >
                    <span>{file.name} ({Math.max(1, Math.round(file.size / 1024))} KB)</span>
                    <button
                      type="button"
                      onClick={() => removeSelectedFile(idx)}
                      style={{ background: 'none', border: 'none', color: 'var(--color-danger, #dc2626)', cursor: 'pointer', fontWeight: 600 }}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" htmlFor="org-verification-notes">Registration / Tax ID Notes (optional)</label>
            <textarea
              id="org-verification-notes"
              rows={2}
              maxLength={1000}
              className="form-input"
              value={docNotes}
              onChange={(e) => setDocNotes(e.target.value)}
              placeholder="e.g., CIN / GST / Registration reference..."
            />
          </div>
          <div>
            <Button type="submit" variant="primary" loading={uploadingDoc}>
              Submit Verification Document
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
