"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, Clock, Calendar, User, ShieldAlert, Scale, ChevronRight, Download, FileText, ExternalLink, Eye, CheckCircle2, Lock, LogIn, UserPlus } from "lucide-react";
import API_BASE from "@/lib/api";

export default function ResourceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const [resource, setResource] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchResource = async () => {
      try {
        const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
        const headers: Record<string, string> = {};
        if (token) headers["Authorization"] = `Bearer ${token}`;
        const res = await fetch(`${API_BASE}/api/resources/${resolvedParams.id}`, { headers });
        if (!res.ok) throw new Error("Legal article not found");
        const data = await res.json();
        setResource(data);
      } catch (err: any) {
        setError(err.message || "Failed to load resource");
      } finally {
        setLoading(false);
      }
    };
    fetchResource();
  }, [resolvedParams.id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-ivory flex items-center justify-center p-8">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (error || !resource) {
    return (
      <div className="min-h-screen bg-ivory py-20 px-4 text-center">
        <div className="max-w-md mx-auto card p-8">
          <h2 className="text-xl font-bold text-slate-900 mb-2">Article Not Found</h2>
          <p className="text-gray-600 text-sm mb-6">{error || "The requested legal document does not exist."}</p>
          <Link href="/resources" className="btn-primary inline-flex items-center gap-2 text-sm">
            <ArrowLeft className="h-4 w-4" /> Back to Knowledge Base
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-ivory min-h-screen pb-20">
      
      {/* Article Header */}
      <div className="bg-primary text-white py-12 px-4">
        <div className="max-w-4xl mx-auto">
          <Link href="/resources" className="inline-flex items-center gap-2 text-gold hover:text-white text-xs font-semibold mb-6 transition">
            <ArrowLeft className="h-4 w-4" /> Back to Legal Library
          </Link>
          <div className="flex items-center gap-2 mb-3">
            <span className="bg-gold text-primary font-bold text-xs uppercase px-2.5 py-0.5 rounded">
              {resource.category}
            </span>
            <span className="text-xs text-gray-300">• {resource.jurisdiction || "Federal & National"}</span>
          </div>
          <h1 className="text-2xl md:text-4xl font-serif font-bold leading-tight mb-4 text-white">
            {resource.title}
          </h1>
          <div className="flex flex-wrap items-center gap-4 text-xs text-gray-300">
            <span className="flex items-center gap-1.5"><User className="h-3.5 w-3.5 text-gold" /> {resource.author}</span>
            <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-gold" /> {resource.read_time}</span>
            <span className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5 text-gold" /> Published Recently</span>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        
        {/* Legal Disclaimer Pill */}
        <div className="bg-blue-50 border border-blue-200 text-blue-900 p-4 rounded-xl text-xs md:text-sm flex items-start gap-3 mb-8">
          <ShieldAlert className="h-5 w-5 text-primary shrink-0 mt-0.5" />
          <p>
            <strong>Educational Disclaimer:</strong> This legal publication provides informational analysis of general principles. Statutory rules vary across states and municipalities. For specific legal representation, consult an attorney.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Article Content */}
          <div className="lg:col-span-2 space-y-6">
            <div className="card p-6 md:p-10 bg-white border border-gray-200">
              <div className="border-b border-gray-100 pb-4 mb-6">
                <p className="text-base text-slate-700 italic font-serif leading-relaxed">
                  "{resource.summary}"
                </p>
              </div>

              {/* Render content paragraphs or Sign In Gate if locked */}
              {resource.locked ? (
                <div className="bg-ivory border border-slate-200 rounded-2xl p-6 md:p-8 text-center my-4">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mx-auto mb-3">
                    <Lock className="h-6 w-6" />
                  </div>
                  <h3 className="font-serif font-bold text-lg text-slate-900 mb-2">
                    Sign In to Read Full Document &amp; Download PDF
                  </h3>
                  <p className="text-sm text-gray-600 max-w-md mx-auto mb-5 leading-relaxed">
                    You are viewing the public summary. Sign in to your TheLawGo account to unlock the complete statutory text and download the official PDF{resource.page_count ? ` (${resource.page_count} pages)` : ""}.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <Link
                      href={`/auth/login?redirect=/resources/${resolvedParams.id}`}
                      className="btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold"
                    >
                      <LogIn className="h-4 w-4" /> Sign In
                    </Link>
                    <Link
                      href="/auth/register"
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-xl border border-gray-300 text-slate-800 hover:bg-white transition"
                    >
                      <UserPlus className="h-4 w-4" /> Create Account
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="prose prose-slate max-w-none text-sm md:text-base text-gray-700 leading-relaxed space-y-4">
                  {resource.content ? (
                    resource.content.split("\n\n").map((block: string, idx: number) => {
                      const trimmed = block.trim();
                      if (trimmed.startsWith("### ")) {
                        return (
                          <h3 key={idx} className="font-serif font-bold text-lg text-slate-900 mt-6 mb-2">
                            {trimmed.replace(/^###\s+/, "")}
                          </h3>
                        );
                      }
                      if (trimmed.startsWith("## ")) {
                        return (
                          <h2 key={idx} className="font-serif font-bold text-xl text-slate-900 mt-8 mb-3">
                            {trimmed.replace(/^##\s+/, "")}
                          </h2>
                        );
                      }
                      return (
                        <p key={idx} className="leading-relaxed whitespace-pre-line">
                          {trimmed}
                        </p>
                      );
                    })
                  ) : null}
                </div>
              )}

              <div className="mt-10 pt-6 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                <span>Subject: {resource.category}</span>
                <span>Jurisdiction: {resource.jurisdiction}</span>
              </div>
            </div>

            {/* Embedded Bare Act Document Viewer if PDF Attached */}
            {resource.pdf_url && (
              <div className="card bg-white border border-gray-200 overflow-hidden shadow-md">
                <div className="bg-slate-900 text-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-gold/20 flex items-center justify-center text-gold shrink-0">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-white flex items-center gap-2">
                        Official Bare Act / Publication
                        <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-semibold px-2 py-0.5 rounded-full border border-emerald-500/30">
                          VERIFIED STATUTE
                        </span>
                      </h4>
                      <p className="text-xs text-gray-300">
                        {resource.page_count ? `${resource.page_count} Pages • ` : ""}Official Government Gazette / Legal Publication
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    <a
                      href={resource.pdf_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-gray-200 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Full Tab
                    </a>
                    <a
                      href={resource.pdf_url}
                      download={resource.file_name || `${resource.title.replace(/\s+/g, '_')}.pdf`}
                      className="px-3.5 py-1.5 rounded-lg bg-gold text-primary hover:bg-amber-400 text-xs font-bold flex items-center gap-1.5 transition shadow-sm"
                    >
                      <Download className="h-3.5 w-3.5" /> Download Bare Act PDF
                    </a>
                  </div>
                </div>

                <div className="h-[750px] w-full bg-slate-100">
                  <iframe
                    src={`${resource.pdf_url}#toolbar=1`}
                    className="w-full h-full border-0"
                    title={resource.title}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Consultation CTA Sidebar */}
          <div className="lg:col-span-1 space-y-6">
            {/* Dedicated PDF Attachment Sidebar Card */}
            {resource.pdf_url && (
              <div className="card p-6 bg-linear-to-br from-slate-900 to-slate-800 text-white border-0 shadow-lg">
                <div className="flex items-center gap-2 text-gold text-xs font-bold uppercase tracking-wider mb-2">
                  <FileText className="h-4 w-4" /> Attached Legal Document
                </div>
                <h4 className="font-serif font-bold text-base text-white mb-2 leading-snug">
                  Download Statutory Text
                </h4>
                <p className="text-xs text-gray-300 mb-4 leading-relaxed">
                  Access the complete, unabridged official government statutory bare act and regulations ({resource.page_count || 10}+ pages).
                </p>
                <div className="space-y-2">
                  <a
                    href={resource.pdf_url}
                    download={resource.file_name || `${resource.title.replace(/\s+/g, '_')}.pdf`}
                    className="w-full py-2.5 px-4 bg-gold hover:bg-amber-400 text-primary font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition shadow-sm"
                  >
                    <Download className="h-4 w-4" /> Download Official PDF
                  </a>
                  <a
                    href={resource.pdf_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2 px-4 bg-white/10 hover:bg-white/20 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-2 transition"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Open in New Window
                  </a>
                </div>
              </div>
            )}

            <div className="card p-6 sticky top-24 border border-gray-200">
              <div className="w-12 h-12 bg-blue-100 text-primary rounded-xl flex items-center justify-center mb-4">
                <Scale className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-2">Need Advice On This Subject?</h3>
              <p className="text-xs text-gray-600 mb-6 leading-relaxed">
                Connect directly with our board-certified lawyers specializing in {resource.category} to review your facts in private consultation.
              </p>
              <div className="space-y-3">
                <Link href="/lawyers" className="btn-primary w-full text-center block py-2.5 text-xs font-semibold shadow-sm">
                  Find a Specialized Lawyer
                </Link>
                <Link href="/ai" className="btn-outline w-full text-center block py-2 text-xs font-semibold">
                  Ask AI Legal Assistant
                </Link>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
