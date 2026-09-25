import React, { useState, useEffect, useRef } from 'react';
import { PenTool, Image as ImageIcon, Stamp, Trash2, Upload, CheckCircle2, X } from 'lucide-react';

export default function SignatureModal({ isOpen, onClose, onSave, approverName, approverRole = 'Approver' }) {
  const [activeTab, setActiveTab] = useState('draw'); // 'draw' | 'upload-sig' | 'chop'
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);

  // States
  const [signatureData, setSignatureData] = useState('');
  const [chopData, setChopData] = useState('');
  const [companyName, setCompanyName] = useState('HTG ROBOTICS CORP');
  const [chopType, setChopType] = useState('upload'); // 'upload' | 'generated'

  useEffect(() => {
    if (isOpen) {
      setSignatureData('');
      setChopData('');
      setHasDrawn(false);
      setActiveTab('draw');
      setTimeout(initCanvas, 50);
    }
  }, [isOpen]);

  const initCanvas = () => {
    if (canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#0f172a';
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  // Canvas Drawing Handlers
  const startDrawing = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX || (e.touches && e.touches[0].clientX)) - rect.left) * (canvas.width / rect.width);
    const y = ((e.clientY || (e.touches && e.touches[0].clientY)) - rect.top) * (canvas.height / rect.height);
    
    const ctx = canvas.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
    setHasDrawn(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX || (e.touches && e.touches[0].clientX)) - rect.left) * (canvas.width / rect.width);
    const y = ((e.clientY || (e.touches && e.touches[0].clientY)) - rect.top) * (canvas.height / rect.height);
    
    const ctx = canvas.getContext('2d');
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (isDrawing && canvasRef.current) {
      setIsDrawing(false);
      setSignatureData(canvasRef.current.toDataURL());
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
    setSignatureData('');
  };

  // Upload Signature Handler
  const handleSignatureUpload = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => setSignatureData(e.target.result);
    reader.readAsDataURL(file);
  };

  // Upload Chop Handler
  const handleChopUpload = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => setChopData(e.target.result);
    reader.readAsDataURL(file);
  };

  // Generate Digital Company Chop Stamp
  const generateDigitalChop = () => {
    const c = document.createElement('canvas');
    c.width = 240;
    c.height = 240;
    const ctx = c.getContext('2d');

    // Outer circle
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(120, 120, 110, 0, Math.PI * 2);
    ctx.stroke();

    // Inner circle
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(120, 120, 100, 0, Math.PI * 2);
    ctx.stroke();

    // Red Star in Center
    ctx.fillStyle = '#dc2626';
    ctx.font = '32px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', 120, 95);

    // Center approval text
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.fillText('OFFICIALLY', 120, 130);
    ctx.fillText('APPROVED', 120, 150);

    // Date
    const today = new Date().toISOString().split('T')[0].replace(/-/g, '.');
    ctx.font = 'bold 11px Arial, sans-serif';
    ctx.fillText(today, 120, 172);

    // Curved Text at Top
    ctx.save();
    ctx.translate(120, 120);
    const text = companyName.toUpperCase();
    const radius = 80;
    const angleStep = Math.PI / (text.length + 3);
    const startAngle = -Math.PI / 2 - ((text.length - 1) * angleStep) / 2;

    for (let i = 0; i < text.length; i++) {
      const charAngle = startAngle + i * angleStep;
      ctx.save();
      ctx.rotate(charAngle);
      ctx.translate(0, -radius);
      ctx.font = 'bold 13px Arial, sans-serif';
      ctx.fillStyle = '#dc2626';
      ctx.textAlign = 'center';
      ctx.fillText(text[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();

    setChopData(c.toDataURL());
  };

  const handleSave = () => {
    if (!signatureData && !chopData && activeTab === 'draw' && canvasRef.current && hasDrawn) {
      const drawn = canvasRef.current.toDataURL();
      onSave({
        signature: drawn,
        chop: chopData || null,
        signedAt: new Date().toISOString().split('T')[0]
      });
      onClose();
      return;
    }

    if (!signatureData && !chopData) {
      alert("Please provide a signature or an official company chop.");
      return;
    }

    onSave({
      signature: signatureData || null,
      chop: chopData || null,
      signedAt: new Date().toISOString().split('T')[0]
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[99999] flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-100 dark:border-slate-800 flex flex-col max-h-[92vh] overflow-hidden">
        
        {/* Header */}
        <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h3 className="text-lg font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Stamp className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              Sign Document &amp; Apply Official Chop
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Approver: <span className="font-semibold text-slate-700 dark:text-slate-200">{approverName || 'Approver'}</span> ({approverRole})
            </p>
          </div>
          <button 
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl mt-4 gap-1">
          <button
            type="button"
            onClick={() => { setActiveTab('draw'); setTimeout(initCanvas, 50); }}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              activeTab === 'draw' ? 'bg-white dark:bg-slate-900 shadow-xs text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" /> Draw Signature
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('upload-sig')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              activeTab === 'upload-sig' ? 'bg-white dark:bg-slate-900 shadow-xs text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" /> Upload Signature Pic
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('chop')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              activeTab === 'chop' ? 'bg-white dark:bg-slate-900 shadow-xs text-red-600 dark:text-red-400' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Stamp className="w-3.5 h-3.5 text-red-500" /> Official Chop / Seal
          </button>
        </div>

        {/* Tab Content Body */}
        <div className="flex-1 overflow-y-auto py-4 space-y-4">
          
          {/* TAB 1: Draw Signature */}
          {activeTab === 'draw' && (
            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs text-slate-500 dark:text-slate-400">
                <span>Draw your signature with mouse, stylus, or touch:</span>
                <button
                  type="button"
                  onClick={clearCanvas}
                  className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Clear Canvas
                </button>
              </div>
              <div className="border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden bg-slate-50/50 dark:bg-slate-950/50 hover:border-indigo-400 dark:hover:border-indigo-500 transition">
                <canvas
                  ref={canvasRef}
                  width={500}
                  height={180}
                  className="cursor-crosshair w-full block bg-white h-[180px]"
                  onMouseDown={startDrawing}
                  onMouseMove={draw}
                  onMouseUp={stopDrawing}
                  onMouseLeave={stopDrawing}
                  onTouchStart={startDrawing}
                  onTouchMove={draw}
                  onTouchEnd={stopDrawing}
                />
              </div>
            </div>
          )}

          {/* TAB 2: Upload Signature Picture */}
          {activeTab === 'upload-sig' && (
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Upload image of your handwritten signature (PNG / JPG / WebP):
              </label>
              <div
                onPaste={(e) => {
                  const items = e.clipboardData?.items;
                  if (items) {
                    for (let i = 0; i < items.length; i++) {
                      if (items[i].type.includes('image')) {
                        const file = items[i].getAsFile();
                        handleSignatureUpload(file);
                        break;
                      }
                    }
                  }
                }}
                tabIndex={0}
                className="border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 rounded-2xl p-6 text-center cursor-pointer transition bg-slate-50/50 dark:bg-slate-800/40 focus:outline-indigo-500"
              >
                {signatureData ? (
                  <div className="space-y-2">
                    <img src={signatureData} alt="Signature Preview" className="max-h-28 mx-auto object-contain bg-white p-2 rounded-lg border border-slate-200 dark:border-slate-700 shadow-2xs" />
                    <button
                      type="button"
                      onClick={() => setSignatureData('')}
                      className="text-xs text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 underline font-semibold"
                    >
                      Remove &amp; Choose Another
                    </button>
                  </div>
                ) : (
                  <label className="cursor-pointer block space-y-2">
                    <Upload className="w-8 h-8 text-indigo-400 mx-auto" />
                    <div className="text-xs text-slate-700 dark:text-slate-200 font-bold">Click to upload signature picture, or paste with Ctrl+V</div>
                    <div className="text-[10px] text-slate-400">Transparent PNG with high contrast recommended</div>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleSignatureUpload(e.target.files?.[0])}
                    />
                  </label>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: Official Company Chop / Seal */}
          {activeTab === 'chop' && (
            <div className="space-y-3">
              <div className="flex gap-2 mb-2">
                <button
                  type="button"
                  onClick={() => setChopType('upload')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                    chopType === 'upload' ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/50' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Upload Chop Image
                </button>
                <button
                  type="button"
                  onClick={() => { setChopType('generated'); generateDigitalChop(); }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                    chopType === 'generated' ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/50' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Generate Digital Company Seal
                </button>
              </div>

              {chopType === 'upload' ? (
                <div
                  onPaste={(e) => {
                    const items = e.clipboardData?.items;
                    if (items) {
                      for (let i = 0; i < items.length; i++) {
                        if (items[i].type.includes('image')) {
                          const file = items[i].getAsFile();
                          handleChopUpload(file);
                          break;
                        }
                      }
                    }
                  }}
                  tabIndex={0}
                  className="border-2 border-dashed border-red-200 dark:border-red-900/50 hover:border-red-400 rounded-2xl p-6 text-center cursor-pointer transition bg-red-50/20 dark:bg-red-950/20"
                >
                  {chopData ? (
                    <div className="space-y-2">
                      <img src={chopData} alt="Company Chop Preview" className="max-h-28 mx-auto object-contain bg-white p-2 rounded-full border border-red-200 dark:border-red-900/50 shadow-xs" />
                      <button
                        type="button"
                        onClick={() => setChopData('')}
                        className="text-xs text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 underline font-semibold"
                      >
                        Remove Chop
                      </button>
                    </div>
                  ) : (
                    <label className="cursor-pointer block space-y-2">
                      <Stamp className="w-8 h-8 text-red-500 mx-auto" />
                      <div className="text-xs text-slate-700 dark:text-slate-200 font-bold">Upload official company stamp / red seal image</div>
                      <div className="text-[10px] text-slate-400">Round seal, oval stamp, or department chop (PNG/JPG)</div>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleChopUpload(e.target.files?.[0])}
                      />
                    </label>
                  )}
                </div>
              ) : (
                <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Company / Organization Name on Seal:</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="e.g. HTG ROBOTICS CORP"
                        className="flex-1 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:border-red-500 outline-none"
                      />
                      <button
                        type="button"
                        onClick={generateDigitalChop}
                        className="px-4 py-2 bg-red-600 text-white rounded-xl text-xs font-bold hover:bg-red-700 transition cursor-pointer"
                      >
                        Re-generate
                      </button>
                    </div>
                  </div>
                  {chopData && (
                    <div className="text-center pt-2">
                      <img src={chopData} alt="Digital Stamp" className="w-24 h-24 mx-auto object-contain" />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Combined Approval Certificate Live Preview */}
          <div className="bg-gradient-to-br from-slate-50 dark:from-slate-800/80 to-indigo-50/30 dark:to-indigo-950/20 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Live Approval Preview (Report Output)</span>
              {(signatureData || chopData) && (
                <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-full border border-emerald-100 dark:border-emerald-800/60">
                  <CheckCircle2 className="w-3 h-3" /> Ready to Apply
                </span>
              )}
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex items-center justify-between min-h-[70px]">
              <div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">{approverName || 'Approver'}</div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">{approverRole}</div>
                <div className="text-[9px] text-indigo-600 dark:text-indigo-400 font-mono mt-0.5">Date: {new Date().toISOString().split('T')[0]}</div>
              </div>

              <div className="flex items-center gap-3">
                {signatureData ? (
                  <div className="border border-slate-200 rounded-lg p-1.5 bg-white shadow-2xs">
                    <img src={signatureData} alt="Signature" className="h-10 max-w-[120px] object-contain block" />
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-400 dark:text-slate-500 italic">No signature yet</span>
                )}

                {chopData && (
                  <div className="relative">
                    <img src={chopData} alt="Chop" className="h-12 w-12 object-contain rounded-full shadow-2xs" />
                  </div>
                )}
              </div>
            </div>
          </div>

        </div>

        {/* Footer Actions */}
        <div className="flex justify-between items-center pt-3 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition shadow-sm hover:shadow-indigo-100 flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" /> Apply Signature &amp; Stamp
          </button>
        </div>

      </div>
    </div>
  );
}
