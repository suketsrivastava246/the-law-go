"use client";
import API_BASE from "@/lib/api";

import Link from "next/link";
import { Scale, Upload, Briefcase, FileText, CheckCircle2, Trash2, Eye, Plus, ShieldCheck } from "lucide-react";
import { useState, useRef } from "react";

interface UploadedDoc {
  name: string;
  type: string;
  size: string;
  url?: string;
  uploaded_at: string;
}

export default function LawyerRegistrationPage() {
  const [isSuccess, setIsSuccess] = useState(false);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [experience, setExperience] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [barNumber, setBarNumber] = useState("");
  const [qualifications, setQualifications] = useState("");
  const [password, setPassword] = useState(""); // adding a basic password field just for prototype flow
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Document Uploads State
  const [documents, setDocuments] = useState<UploadedDoc[]>([]);
  const [docCategory, setDocCategory] = useState("Bar Council ID / License");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newDocs: UploadedDoc[] = Array.from(files).map((f) => ({
      name: f.name,
      type: docCategory,
      size: `${(f.size / (1024 * 1024)).toFixed(2)} MB`,
      url: URL.createObjectURL(f),
      uploaded_at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }));

    setDocuments((prev) => [...prev, ...newDocs]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeDoc = (index: number) => {
    setDocuments((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE}/api/auth/register-lawyer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user: {
            full_name: fullName,
            email: email,
            phone: phone,
            password: password || "tempPassword123!", // fallback if they don't enter one
            role: "lawyer"
          },
          lawyer_data: {
            specialization: specialization,
            experience_years: parseInt(experience) || 0,
            bar_number: barNumber,
            qualifications: qualifications,
            location: "Remote",
            fee_per_hour: 150.0,
            about: "I am a dedicated professional...",
            documents: documents.map((d) => ({
              name: d.name,
              type: d.type,
              size: d.size,
              uploaded_at: d.uploaded_at
            }))
          }
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || "Registration failed");
      }

      setIsSuccess(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (isSuccess) {
    return (
      <div className="min-h-screen bg-ivory flex items-center justify-center p-4">
        <div className="card p-8 md:p-12 max-w-lg w-full text-center">
          <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="h-10 w-10 text-blue-600" />
          </div>
          <h1 className="text-3xl font-serif font-bold text-slate-900 mb-4">Application Submitted</h1>
          <p className="text-gray-600 mb-8">
            Thank you for applying to join THE LAW GO network. Our team will review your credentials and verify your license. You will hear from us within 3-5 business days.
          </p>
          <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 p-4 rounded-lg text-sm mb-8 text-left">
            <strong>Important:</strong> Your profile will not be visible in the directory until the verification process is fully completed.
          </div>
          <Link href="/" className="btn-primary w-full inline-block text-center">
            Return to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ivory py-16 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-10">
          <Link href="/" className="inline-flex items-center justify-center mb-6">
            <Scale className="h-12 w-12 text-gold" />
          </Link>
          <h1 className="text-3xl md:text-4xl font-serif font-bold text-slate-900">Join Our Professional Network</h1>
          <p className="text-gray-600 mt-4 max-w-2xl mx-auto">
            Apply to become a verified legal professional on THE LAW GO. Expand your practice and connect with clients securely.
          </p>
        </div>

        <div className="card p-6 md:p-10">
          {error && <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm mb-4">{error}</div>}
          <form className="space-y-8" onSubmit={handleSubmit}>
            
            {/* Personal Details */}
            <div>
              <h2 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-2 border-b pb-2">
                <Briefcase className="h-5 w-5 text-primary" /> Personal Details
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Full Legal Name</label>
                  <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary" required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Email Address</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary" required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Phone Number</label>
                  <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary" required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Password</label>
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary" required />
                </div>
              </div>
            </div>

            {/* Professional Details */}
            <div>
              <h2 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-2 border-b pb-2">
                <Scale className="h-5 w-5 text-primary" /> Professional Details
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Primary Specialization</label>
                  <select value={specialization} onChange={(e) => setSpecialization(e.target.value)} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary" required>
                    <option value="">Select a specialization...</option>
                    <option>Family & Marriage Law</option>
                    <option>Corporate & Business Law</option>
                    <option>Criminal Law</option>
                    <option>Civil & Property Law</option>
                    <option>Cyber Crime</option>
                    <option>Taxation & Finance</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Years of Experience</label>
                  <input type="number" min="0" value={experience} onChange={(e) => setExperience(e.target.value)} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary" required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Bar Association / Registration Number</label>
                  <input type="text" value={barNumber} onChange={(e) => setBarNumber(e.target.value)} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary" required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Qualifications (Comma separated)</label>
                  <input type="text" value={qualifications} onChange={(e) => setQualifications(e.target.value)} placeholder="e.g., J.D. Harvard Law, B.A. Yale" className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary" required />
                </div>
              </div>
            </div>

            {/* Document Upload Section */}
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-2 mb-4">
                <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="h-5 w-5 text-primary" /> Credentials & Verification Documents
                </h2>
                <span className="text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-full font-semibold flex items-center gap-1 self-start sm:self-auto">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Secure 256-Bit Verification
                </span>
              </div>

              <p className="text-xs text-gray-500 mb-4">
                Please attach official credentials to expedite your bar verification and onboarding. Accepted formats: PDF, PNG, JPG (max 15MB each).
              </p>

              {/* Category Selector & Upload Trigger */}
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 mb-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Select Document Type to Attach
                    </label>
                    <select
                      value={docCategory}
                      onChange={(e) => setDocCategory(e.target.value)}
                      className="w-full p-2.5 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-primary focus:border-primary font-medium text-slate-800"
                    >
                      <option>Bar Council ID / State Bar License</option>
                      <option>Certificate of Practice (COP)</option>
                      <option>Degree Certificate (LL.B. / LL.M. / J.D.)</option>
                      <option>Government Issued Identity Proof (Aadhaar / Passport)</option>
                      <option>Firm Association / Empanelment Letter</option>
                      <option>Other Supporting Credential</option>
                    </select>
                  </div>
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                      onChange={handleFileUpload}
                      className="hidden"
                      id="lawyer-doc-upload"
                    />
                    <label
                      htmlFor="lawyer-doc-upload"
                      className="btn-primary w-full py-2.5 px-4 text-xs font-semibold rounded-lg flex items-center justify-center gap-2 cursor-pointer shadow-sm hover:opacity-95 transition"
                    >
                      <Plus className="h-4 w-4 text-gold" /> Choose & Attach File
                    </label>
                  </div>
                </div>
              </div>

              {/* Drag/Drop Box Fallback */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-gray-300 hover:border-primary rounded-xl p-6 text-center bg-white hover:bg-blue-50/30 transition-all cursor-pointer mb-5 group"
              >
                <Upload className="h-8 w-8 text-gray-400 group-hover:text-primary mx-auto mb-2 transition-colors" />
                <p className="text-sm text-slate-800 font-semibold mb-0.5">Click to browse or drop documents here</p>
                <p className="text-xs text-gray-500">Currently tagged under: <span className="font-bold text-primary">{docCategory}</span></p>
              </div>

              {/* Uploaded Documents List */}
              {documents.length > 0 && (
                <div className="space-y-2 mb-6">
                  <div className="flex items-center justify-between text-xs font-bold text-gray-700 px-1">
                    <span>Attached Documents ({documents.length})</span>
                    <span className="text-gray-400">Ready for review submission</span>
                  </div>
                  <div className="card divide-y divide-gray-100 border border-gray-200 overflow-hidden">
                    {documents.map((doc, idx) => (
                      <div key={idx} className="p-3.5 flex items-center justify-between gap-3 bg-white hover:bg-gray-50 transition-colors">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-200 text-primary flex items-center justify-center shrink-0">
                            <FileText className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-xs sm:text-sm text-slate-900 truncate">{doc.name}</p>
                            <div className="flex items-center gap-2 text-[11px] text-gray-500">
                              <span className="font-semibold text-primary">{doc.type}</span>
                              <span>•</span>
                              <span>{doc.size}</span>
                              <span>•</span>
                              <span>{doc.uploaded_at}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {doc.url && (
                            <a
                              href={doc.url}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1.5 text-gray-500 hover:text-primary hover:bg-gray-100 rounded-md transition"
                              title="Preview Document"
                            >
                              <Eye className="h-4 w-4" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => removeDoc(idx)}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md transition"
                            title="Remove Document"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="bg-blue-50 border border-blue-100 p-4 rounded-lg text-sm text-blue-800">
              By submitting this form, you agree to our verification process. You will not be listed as a verified professional on the platform until manual verification is complete.
            </div>

            <button type="submit" disabled={loading} className="w-full btn-primary py-4 text-lg shadow-md flex items-center justify-center gap-2">
              {loading ? (
                <span>Submitting Credentials...</span>
              ) : (
                <span>Submit Application & Verification Documents</span>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}


