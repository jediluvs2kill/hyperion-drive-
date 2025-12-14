import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from "@google/genai";
import { MessageSquare, Send, X, MapPin, Loader2, Navigation } from 'lucide-react';
import { ChatMessage, Coordinates } from '../types';

interface CopilotProps {
  coords: Coordinates | null;
  speed: number;
  unit: string;
}

const Copilot: React.FC<CopilotProps> = ({ coords, speed, unit }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'model',
      text: "I'm your AI Copilot. Driving somewhere interesting? Ask me about nearby landmarks or directions.",
      timestamp: Date.now()
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isOpen]);

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMsg: ChatMessage = {
      role: 'user',
      text: input,
      timestamp: Date.now()
    };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      let locationContext = "Location unknown.";
      let toolConfig = undefined;

      if (coords) {
        locationContext = `Current Speed: ${Math.round(speed)} ${unit}. Lat: ${coords.latitude}, Long: ${coords.longitude}.`;
        toolConfig = {
          retrievalConfig: {
            latLng: {
              latitude: coords.latitude,
              longitude: coords.longitude
            }
          }
        };
      }

      const prompt = `${input} (Context: ${locationContext})`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
          systemInstruction: "You are a helpful in-car driving assistant. Keep responses concise (under 50 words) and safety-focused. Do not format with markdown, just plain text. If the user asks for places, use Google Maps.",
          tools: [{ googleMaps: {} }],
          toolConfig: toolConfig
        }
      });

      const responseText = response.text || "I couldn't get a response. Drive safely!";
      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      
      const links: Array<{uri: string, title: string}> = [];
      if (groundingChunks) {
        groundingChunks.forEach((chunk: any) => {
             if (chunk.maps?.uri) {
                 links.push({ uri: chunk.maps.uri, title: chunk.maps.title || 'View on Maps' });
             }
             if (chunk.web?.uri) {
                 links.push({ uri: chunk.web.uri, title: chunk.web.title || 'Source' });
             }
        });
      }

      setMessages(prev => [...prev, {
        role: 'model',
        text: responseText,
        timestamp: Date.now(),
        groundingLinks: links.length > 0 ? links : undefined
      }]);

    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, {
        role: 'model',
        text: "Sorry, I lost connection. Keep your eyes on the road.",
        timestamp: Date.now()
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Floating Action Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 bg-neon-blue text-cyber-black p-4 rounded-full shadow-neon hover:scale-105 transition-transform z-50 flex items-center justify-center"
        >
          <MessageSquare className="w-6 h-6" />
        </button>
      )}

      {/* Chat Interface */}
      <div 
        className={`fixed inset-y-0 right-0 w-full sm:w-96 bg-cyber-gray/95 backdrop-blur-md border-l border-slate-800 shadow-2xl transform transition-transform duration-300 ease-in-out z-50 flex flex-col ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}
      >
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-cyber-black/50">
          <div className="flex items-center gap-2">
             <Navigation className="w-5 h-5 text-neon-blue" />
             <h2 className="font-bold text-white tracking-wider">AI CO-PILOT</h2>
          </div>
          <button onClick={() => setIsOpen(false)} className="text-slate-400 hover:text-white">
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((msg, idx) => (
            <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div 
                className={`max-w-[85%] p-3 rounded-2xl text-sm leading-relaxed ${
                  msg.role === 'user' 
                    ? 'bg-neon-blue/20 text-neon-blue border border-neon-blue/30 rounded-br-none' 
                    : 'bg-slate-800 text-slate-200 border border-slate-700 rounded-bl-none'
                }`}
              >
                {msg.text}
              </div>
              {msg.groundingLinks && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {msg.groundingLinks.map((link, i) => (
                    <a 
                      key={i} 
                      href={link.uri} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-xs bg-slate-900 border border-slate-700 px-2 py-1 rounded text-neon-purple hover:border-neon-purple transition-colors"
                    >
                      <MapPin className="w-3 h-3" />
                      {link.title}
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))}
          {isLoading && (
            <div className="flex items-start">
              <div className="bg-slate-800 p-3 rounded-2xl rounded-bl-none border border-slate-700">
                <Loader2 className="w-4 h-4 animate-spin text-neon-blue" />
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-4 bg-cyber-black/50 border-t border-slate-800">
          <div className="flex items-center gap-2 relative">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Ask for directions or info..."
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-neon-blue text-white placeholder-slate-500 pr-10"
              disabled={isLoading}
            />
            <button 
              onClick={handleSend}
              disabled={isLoading || !input.trim()}
              className="absolute right-2 p-2 text-neon-blue hover:text-white disabled:opacity-50 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export default Copilot;