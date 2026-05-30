import { useState, DragEvent } from 'react';

interface Props {
  onFileSelect: (file: File) => void;
  selectedFile: File | null;
}

export default function VideoUpload({ onFileSelect, selectedFile }: Props) {
  const [isDragging, setIsDragging] = useState(false);

  function handleDrop(e: DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('video/')) onFileSelect(file);
  }

  function handleDragOver(e: DragEvent) {
    e.preventDefault();
    setIsDragging(true);
  }

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={() => setIsDragging(false)}
      className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
        isDragging ? 'border-indigo-500 bg-indigo-50' : 'border-gray-300'
      }`}
    >
      {selectedFile ? (
        <p className="text-gray-700">{selectedFile.name} ({(selectedFile.size / 1024 / 1024).toFixed(1)} MB)</p>
      ) : (
        <div>
          <p className="text-gray-500 mb-2">Drag and drop a video file here, or</p>
          <label className="cursor-pointer text-indigo-600 hover:text-indigo-800 font-medium">
            browse files
            <input type="file" accept="video/*" className="hidden" onChange={e => {
              const file = e.target.files?.[0];
              if (file) onFileSelect(file);
            }} />
          </label>
        </div>
      )}
    </div>
  );
}
