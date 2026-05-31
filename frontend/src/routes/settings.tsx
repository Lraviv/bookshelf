import { createFileRoute } from '@tanstack/react-router';
import { useState, useRef, useEffect } from 'react';
import { useMe, useUpdateMe } from '../api/hooks';
import { Settings, Loader2, Upload, User as UserIcon, Smile, Star, Heart, Zap, Coffee, Ghost, Cat, Dog, Moon, Sun, Music, Camera, Gamepad2, BookOpen } from 'lucide-react';

const PREDEFINED_ICONS = [
  { id: 'User', icon: <UserIcon size={24} /> },
  { id: 'Smile', icon: <Smile size={24} /> },
  { id: 'Star', icon: <Star size={24} /> },
  { id: 'Heart', icon: <Heart size={24} /> },
  { id: 'Zap', icon: <Zap size={24} /> },
  { id: 'Coffee', icon: <Coffee size={24} /> },
  { id: 'Ghost', icon: <Ghost size={24} /> },
  { id: 'Cat', icon: <Cat size={24} /> },
  { id: 'Dog', icon: <Dog size={24} /> },
  { id: 'Moon', icon: <Moon size={24} /> },
  { id: 'Sun', icon: <Sun size={24} /> },
  { id: 'Music', icon: <Music size={24} /> },
  { id: 'Camera', icon: <Camera size={24} /> },
  { id: 'Gamepad2', icon: <Gamepad2 size={24} /> },
  { id: 'BookOpen', icon: <BookOpen size={24} /> },
];

const COUNTRY_CODES = [
  { code: '+1', label: 'US/CA (+1)' },
  { code: '+44', label: 'UK (+44)' },
  { code: '+61', label: 'AU (+61)' },
  { code: '+972', label: 'IL (+972)' },
  { code: '+91', label: 'IN (+91)' },
  { code: '+49', label: 'DE (+49)' },
  { code: '+33', label: 'FR (+33)' },
];

const SettingsPage = () => {
  const { data: user, isLoading } = useMe();
  const updateMutation = useUpdateMe();
  
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [gender, setGender] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [selectedIcon, setSelectedIcon] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user) {
      setEmail(user.email || '');
      setFirstName(user.first_name || '');
      setLastName(user.last_name || '');
      setPhone(user.phone || '');
      setCountryCode(user.country_code || '');
      setGender(user.gender || '');
      
      if (user.image_url?.startsWith('icon:')) {
        setSelectedIcon(user.image_url.split(':')[1]);
        setImageUrl(null);
      } else {
        setImageUrl(user.image_url || null);
        setSelectedIcon(null);
      }
    }
  }, [user]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImageUrl(reader.result as string);
        setSelectedIcon(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalImage = imageUrl || (selectedIcon ? `icon:${selectedIcon}` : null);
    
    await updateMutation.mutateAsync({ 
      email: email !== user?.email ? email : undefined, 
      first_name: firstName !== user?.first_name ? firstName : undefined,
      last_name: lastName !== user?.last_name ? lastName : undefined,
      phone: phone !== user?.phone ? (phone || undefined) : undefined, 
      country_code: countryCode !== user?.country_code ? (countryCode || undefined) : undefined,
      gender: gender !== user?.gender ? (gender || undefined) : undefined, 
      image_url: finalImage !== user?.image_url ? finalImage : undefined
    });
  };

  if (isLoading) {
    return (
      <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
        <Loader2 className="spinner" size={32} color="var(--accent)" />
      </div>
    );
  }

  return (
    <div style={{ padding: '2rem', maxWidth: '600px', margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '2rem' }}>
        <Settings size={28} color="var(--accent)" />
        <h1 style={{ fontSize: '1.8rem', margin: 0 }}>Account Settings</h1>
      </div>
      
      <div style={{ background: 'var(--bg-2)', padding: '2rem', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)' }}>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          <div style={{ display: 'flex', gap: '1rem' }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem', color: 'var(--text-2)' }}>First Name</label>
              <input value={firstName} onChange={e => setFirstName(e.target.value)} required style={{ width: '100%' }} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem', color: 'var(--text-2)' }}>Last Name</label>
              <input value={lastName} onChange={e => setLastName(e.target.value)} required style={{ width: '100%' }} />
            </div>
          </div>
          
          <div>
            <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem', color: 'var(--text-2)' }}>Email Address</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} required style={{ width: '100%' }} />
          </div>

          <div style={{ display: 'flex', gap: '1rem' }}>
            <div style={{ flex: 1.5 }}>
              <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem', color: 'var(--text-2)' }}>Phone Number</label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <select value={countryCode} onChange={e => setCountryCode(e.target.value)} style={{ width: '100px', padding: '0.6rem', borderRadius: 'var(--radius)', border: '1px solid var(--border)', background: 'var(--bg)' }}>
                  <option value="">Code</option>
                  {COUNTRY_CODES.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
                </select>
                <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} style={{ flex: 1 }} placeholder="12345678" />
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem', color: 'var(--text-2)' }}>Gender</label>
              <select value={gender} onChange={e => setGender(e.target.value)} style={{ width: '100%', padding: '0.6rem', borderRadius: 'var(--radius)', border: '1px solid var(--border)', background: 'var(--bg)' }}>
                <option value="">Select...</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="non-binary">Non-binary</option>
                <option value="prefer-not-to-say">Prefer not to say</option>
              </select>
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: '1.5rem', marginTop: '0.5rem' }}>
            <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '1rem', color: 'var(--text-2)', fontWeight: 600 }}>Profile Avatar</label>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', marginBottom: '1.5rem' }}>
              <div 
                style={{ 
                  width: '80px', height: '80px', borderRadius: '50%', background: 'var(--bg)', 
                  border: '2px dashed var(--border)', display: 'flex', alignItems: 'center', 
                  justifyContent: 'center', overflow: 'hidden', color: 'var(--text-2)'
                }}
              >
                {imageUrl ? (
                  <img src={imageUrl} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : selectedIcon ? (
                  PREDEFINED_ICONS.find(i => i.id === selectedIcon)?.icon
                ) : (
                  <UserIcon size={32} />
                )}
              </div>
              
              <div style={{ flex: 1 }}>
                <input type="file" accept="image/*" ref={fileInputRef} onChange={handleImageUpload} style={{ display: 'none' }} />
                <button type="button" className="btn-ghost" onClick={() => fileInputRef.current?.click()} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
                  <Upload size={16} /> Upload New Photo
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {PREDEFINED_ICONS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => { setSelectedIcon(item.id); setImageUrl(null); }}
                  style={{
                    background: selectedIcon === item.id ? 'var(--accent)' : 'var(--bg)',
                    color: selectedIcon === item.id ? 'white' : 'var(--text)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius)',
                    padding: '0.6rem',
                    cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    transition: 'all 0.2s'
                  }}
                >
                  {item.icon}
                </button>
              ))}
            </div>
          </div>
          
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
            <button type="submit" className="btn-primary" disabled={updateMutation.isPending} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              {updateMutation.isPending ? <Loader2 size={18} className="spinner" /> : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const Route = createFileRoute('/settings')({
  component: SettingsPage,
});
