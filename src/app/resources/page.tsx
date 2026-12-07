"use client";
import API_BASE from "@/lib/api";

import { useState, useEffect } from "react";
import Link from "next/link";
import LawLoader from "@/components/LawLoader";
import { 
  Search, Book, FileText, Scale, Landmark, Shield, AlertCircle, 
  ArrowRight, Clock, MapPin, Download, ExternalLink, Eye, X, Lock, LogIn, UserPlus
} from "lucide-react";
import { fetchAPI } from "@/lib/api";

const CATEGORIES = [
  { name: "All", icon: Book },
  { name: "Constitution", icon: Landmark },
  { name: "Criminal Law", icon: AlertCircle },
  { name: "Corporate Law", icon: FileText },
  { name: "Family Law", icon: Shield },
  { name: "Civil Litigation", icon: Scale },
  { name: "Taxation", icon: FileText },
  { name: "Banking & Finance", icon: Landmark },
  { name: "Property Law", icon: FileText },
  { name: "Citizen Rights", icon: Shield },
  { name: "Other", icon: FileText },
];

export default function ResourcesPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [resources, setResources] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewPdf, setPreviewPdf] = useState<{ title: string; url: string; pages?: number } | null>(null);
  const [showSignInModal, setShowSignInModal] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    setIsAuthenticated(Boolean(typeof window !== "undefined" && localStorage.getItem("token")));
    const loadResources = async () => {
      try {
        const data = await fetchAPI("/resources/");
        if (data && data.length > 0) {
          setResources(data);
        }
      } catch (err) {
        console.error("Failed to load resources from backend", err);
      } finally {
        setLoading(false);
      }
    };
    loadResources();
  }, []);

  const filteredResources = resources.filter((res) => {
    const matchesSearch = 
      res.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
      res.summary.toLowerCase().includes(searchTerm.toLowerCase()) ||
      res.category.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCat = activeCategory === "All" || res.category.toLowerCase().includes(activeCategory.toLowerCase());
    return matchesSearch && matchesCat;
  });

  return (
    <div className="bg-ivory min-h-screen pb-20">
      
      {/* Header */}
      <div className="bg-primary text-white py-14 px-4">
        <div className="max-w-7xl mx-auto text-center">
          <div className="inline-block bg-gold/20 text-gold text-xs font-semibold uppercase tracking-wider px-3 py-1 rounded-full mb-3">
            Digital Legal Knowledge Base
          </div>
          <h1 className="text-3xl md:text-5xl font-serif font-bold mb-4">Legal Resources & Digital Library</h1>
          <p className="text-gray-300 max-w-2xl mx-auto mb-8 text-sm md:text-base">
            Authoritative educational articles, statutory breakdowns, and practical primers curated by legal professionals.
          </p>

          {/* Search Box */}
          <div className="max-w-2xl mx-auto relative flex items-center">
            <Search className="absolute left-4 text-gray-400 h-5 w-5" />
            <input
              type="text"
              placeholder="Search legal articles, acts, or procedures..."
              className="w-full pl-12 pr-4 py-3.5 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-gold shadow-lg text-sm md:text-base"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        
        {/* Categories Bar */}
        <div className="flex gap-2 overflow-x-auto pb-4 mb-8 no-scrollbar">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isActive = activeCategory === cat.name;
            return (
              <button
                key={cat.name}
                onClick={() => setActiveCategory(cat.name)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition shadow-sm ${
                  isActive 
                    ? "bg-primary text-white ring-2 ring-primary/20" 
                    : "bg-white text-gray-700 hover:bg-gray-50 border border-gray-200"
                }`}
              >
                <Icon className={`h-4 w-4 ${isActive ? "text-gold" : "text-gray-400"}`} />
                {cat.name}
              </button>
            );
          })}
        </div>

        {/* Resources Grid */}
        {loading ? (
          <div className="py-20 text-center">
            <LawLoader size="md" className="mx-auto mb-3" />
            <p className="text-sm text-gray-500">Loading library resources...</p>
          </div>
        ) : filteredResources.length === 0 ? (
          <div className="card p-12 text-center bg-white border border-dashed border-gray-300 rounded-2xl">
            <Book className="h-12 w-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-slate-800">No resources found</h3>
            <p className="text-gray-500 text-sm max-w-sm mx-auto mb-4">
              Try searching with another keyword or selecting "All" categories.
            </p>
            <button onClick={() => { setSearchTerm(""); setActiveCategory("All"); }} className="btn-primary text-xs py-2 px-4">
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredResources.map((res) => (
              <div key={res.id} className="card p-6 flex flex-col justify-between hover:shadow-lg transition-shadow border border-gray-200/80 bg-white rounded-2xl">
                <div>
                  <div className="flex items-center justify-between mb-3 text-xs">
                    <span className="font-semibold text-primary uppercase tracking-wider bg-blue-50 px-2.5 py-1 rounded-md border border-blue-100">
                      {res.category}
                    </span>
                    {(res.pdf_url || res.has_pdf) ? (
                      <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        <FileText className="h-3 w-3" /> PDF {res.page_count ? `(${res.page_count} pgs)` : ""}
                      </span>
                    ) : (
                      <span className="text-gray-400 flex items-center gap-1">
                        <Clock className="h-3 w-3" /> {res.read_time || "5 min read"}
                      </span>
                    )}
                  </div>
                  <h3 className="font-serif font-bold text-lg text-slate-900 mb-2 leading-snug">
                    {res.title}
                  </h3>
                  <p className="text-gray-600 text-xs md:text-sm line-clamp-3 mb-4 leading-relaxed">
                    {res.summary}
                  </p>
                </div>

                {/* PDF Actions & Article Link */}
                <div className="pt-4 border-t border-gray-100 mt-auto space-y-3">
                  {(res.pdf_url || res.has_pdf) && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          if (!isAuthenticated || res.locked || !res.pdf_url) {
                            setShowSignInModal(true);
                            return;
                          }
                          setPreviewPdf({ title: res.title, url: res.pdf_url, pages: res.page_count });
                        }}
                        className="flex-1 py-1.5 px-2.5 bg-primary/10 hover:bg-primary/20 text-primary font-semibold text-xs rounded-lg transition flex items-center justify-center gap-1.5"
                      >
                        {isAuthenticated && !res.locked ? (
                          <><Eye className="h-3.5 w-3.5" /> Read PDF</>
                        ) : (
                          <><Lock className="h-3.5 w-3.5" /> Read PDF</>
                        )}
                      </button>
                      {isAuthenticated && !res.locked && res.pdf_url ? (
                        <a
                          href={res.pdf_url}
                          download={res.file_name || `${res.title.replace(/\s+/g, '_')}.pdf`}
                          className="py-1.5 px-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-xs rounded-lg transition flex items-center justify-center gap-1"
                          title="Download official PDF"
                        >
                          <Download className="h-3.5 w-3.5" /> Save
                        </a>
                      ) : (
                        <button
                          onClick={() => setShowSignInModal(true)}
                          className="py-1.5 px-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-xs rounded-lg transition flex items-center justify-center gap-1"
                          title="Sign in to download official PDF"
                        >
                          <Lock className="h-3.5 w-3.5" /> Save
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-400 font-medium">
                      {res.jurisdiction || "Federal / National"}
                    </span>
                    <Link 
                      href={`/resources/${res.id}`} 
                      className="text-primary font-semibold flex items-center gap-1 hover:text-gold transition-colors"
                    >
                      Statute & Summary <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

      </div>

      {/* ── MODAL: SIGN IN REQUIRED FOR PDF ─────────────────────────────────── */}
      {showSignInModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-7 text-center relative border border-gray-200">
            <button
              onClick={() => setShowSignInModal(false)}
              className="absolute top-4 right-4 p-1.5 text-gray-400 hover:text-slate-700 rounded-lg transition"
              aria-label="Close modal"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto mb-4">
              <Lock className="h-7 w-7" />
            </div>
            <h3 className="font-serif font-bold text-xl text-slate-900 mb-2">
              Sign In to Read &amp; Download PDFs
            </h3>
            <p className="text-sm text-gray-600 mb-6 leading-relaxed">
              You can browse all legal resource summaries freely. Please sign in to your TheLawGo account to view full statutory texts and download official PDFs.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                href="/auth/login?redirect=/resources"
                className="btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold"
              >
                <LogIn className="h-4 w-4" /> Sign In
              </Link>
              <Link
                href="/auth/register"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl border border-gray-300 text-slate-800 hover:bg-gray-50 transition"
              >
                <UserPlus className="h-4 w-4" /> Create Account
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: INTERACTIVE PDF PREVIEW ─────────────────────────────────── */}
      {previewPdf && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 md:p-6 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden border border-gray-200">
            {/* Modal Header */}
            <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="w-8 h-8 rounded-lg bg-gold/20 flex items-center justify-center text-gold shrink-0">
                  <FileText className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-sm truncate">{previewPdf.title}</h3>
                  <p className="text-[11px] text-gray-300">
                    Official Statutory Bare Act {previewPdf.pages ? `• ${previewPdf.pages} Pages` : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={previewPdf.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-gray-200 hover:text-white text-xs font-medium flex items-center gap-1.5 transition"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Full Tab
                </a>
                <a
                  href={previewPdf.url}
                  download
                  className="px-3 py-1.5 rounded-lg bg-gold text-primary hover:bg-amber-400 text-xs font-bold flex items-center gap-1.5 transition shadow-xs"
                >
                  <Download className="h-3.5 w-3.5" /> Download PDF
                </a>
                <button
                  onClick={() => setPreviewPdf(null)}
                  className="p-1.5 text-gray-400 hover:text-white hover:bg-slate-800 rounded-lg transition ml-2"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Modal PDF Viewer Body */}
            <div className="flex-1 bg-slate-100 relative">
              <iframe
                src={`${previewPdf.url}#toolbar=1`}
                className="w-full h-full border-0"
                title={previewPdf.title}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

