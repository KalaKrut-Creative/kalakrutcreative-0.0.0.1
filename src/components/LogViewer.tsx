import React, { useState } from 'react';
import { useLogger } from '@/contexts/LogContext';

const LogViewer: React.FC = () => {
  const { logs } = useLogger();
  const [isOpen, setIsOpen] = useState(false);

  // Don't render in production environments
  if (process.env.NODE_ENV === 'production') {
    return null;
  }

  return (
    <div style={{
      position: 'fixed',
      bottom: '10px',
      right: '10px',
      zIndex: 9999,
      fontFamily: 'monospace',
      fontSize: '12px'
    }}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        style={{
          padding: '8px 12px',
          border: '1px solid #ccc',
          borderRadius: '4px',
          backgroundColor: '#222',
          color: 'white',
          cursor: 'pointer'
        }}
      >
        {isOpen ? 'Close Logs' : 'Show Logs'} ({logs.length})
      </button>
      {isOpen && (
        <div style={{
          width: '600px',
          height: '400px',
          overflowY: 'scroll',
          border: '1px solid #ccc',
          backgroundColor: '#111',
          color: '#eee',
          padding: '10px',
          marginTop: '5px',
          borderRadius: '4px'
        }}>
          <h3 style={{ margin: 0, marginBottom: '10px', borderBottom: '1px solid #444', paddingBottom: '5px' }}>
            Application Logs
          </h3>
          {logs.map((log, index) => (
            <div key={index} style={{ borderBottom: '1px solid #333', padding: '5px 0' }}>
              <div style={{ color: '#888' }}>{log.timestamp}</div>
              <div style={{ color: '#0f0' }}>{log.message}</div>
              {log.data && (
                <pre style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-all', color: '#ff0' }}>
                  {JSON.stringify(log.data, null, 2)}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default LogViewer;
