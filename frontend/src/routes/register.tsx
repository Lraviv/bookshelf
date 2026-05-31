import { createFileRoute, useNavigate, Link } from '@tanstack/react-router';
import { useState, useRef } from 'react';
import { useRegister } from '../api/hooks';
import { BookOpen, Loader2, Upload, User as UserIcon, Smile, Star, Heart, Zap, Coffee, Ghost, Cat, Dog, Moon, Sun, Music, Camera, Gamepad2 } from 'lucide-react';
import styles from '../components/BookFormModal.module.css';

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

const RegisterPage = () => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [gender, setGender] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [selectedIcon, setSelectedIcon] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const registerMutation = useRegister();
  const navigate = useNavigate();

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
    try {
      const finalImage = imageUrl || (selectedIcon ? `icon:${selectedIcon}` : null);
      
      await registerMutation.mutateAsync({ 
        username, 
        email, 
        first_name: firstName,
        last_name: lastName,
        password, 
        phone: phone || undefined, 
        country_code: countryCode || undefined,
        gender: gender || undefined, 
        image_url: finalImage 
      });
      
      setIsSuccess(true);
    } catch (e) {
      // error handled by hooks
    }
  };

  if (isSuccess) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
        <div style={{ background: 'var(--bg-2)', padding: '3rem', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)', width: '100%', maxWidth: '500px', textAlign: 'center' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '64px', height: '64px', borderRadius: '50%', background: 'var(--accent)', color: 'white', marginBottom: '1.5rem' }}>
            <Zap size={32} />
          </div>
          <h1 style={{ fontSize: '1.8rem', margin: '0 0 1rem 0' }}>Registration Successful!</h1>
          <p style={{ color: 'var(--text-2)', marginBottom: '2rem', lineHeight: '1.5' }}>
            We've generated a verification link for you. Since this is a development environment, <strong>please check your backend terminal console</strong> to find your verification link!
          </p>
          <button className="btn-primary" onClick={() => navigate({ to: '/login' })} style={{ width: '100%' }}>
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)', padding: '2rem' }}>
      <div style={{ background: 'var(--bg-2)', padding: '2rem', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)', width: '100%', maxWidth: '600px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem', justifyContent: 'center' }}>
          <BookOpen size={24} color="var(--accent)" />
          <h1 style={{ fontSize: '1.5rem', margin: 0 }}>Create Account</h1>
        </div>
        
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          
          <div style={{ display: 'flex', gap: '1rem' }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem', color: 'var(--text-2)' }}>First Name *</label>
              <input value={firstName} onChange={e => setFirstName(e.target.value)} required style={{ width: '100%' }} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem', color: 'var(--text-2)' }}>Last Name *</label>
              <input value={lastName} onChange={e => setLastName(e.target.value)} required style={{ width: '100%' }} />
            </div>
          </div>
          
          <div style={{ display: 'flex', gap: '1rem' }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem', color: 'var(--text-2)' }}>Username *</label>
              <input value={username} onChange={e => setUsername(e.target.value)} required style={{ width: '100%' }} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem', color: 'var(--text-2)' }}>Email *</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} required style={{ width: '100%' }} />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem', color: 'var(--text-2)' }}>
              Password * <span style={{ fontSize: '0.75rem', opacity: 0.7 }}>(Min 8 chars, 1 uppercase, 1 lowercase, 1 number)</span>
            </label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} required style={{ width: '100%' }} />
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

          <div style={{ borderTop: '1px solid var(--border)', margin: '0.5rem 0', paddingTop: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.5rem', color: 'var(--text-2)' }}>Profile Avatar</label>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
              <div 
                style={{ 
                  width: '64px', height: '64px', borderRadius: '50%', background: 'var(--bg)', 
                  border: '2px dashed var(--border)', display: 'flex', alignItems: 'center', 
                  justifyContent: 'center', overflow: 'hidden', color: 'var(--text-2)'
                }}
              >
                {imageUrl ? (
                  <img src={imageUrl} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : selectedIcon ? (
                  PREDEFINED_ICONS.find(i => i.id === selectedIcon)?.icon
                ) : (
                  <UserIcon size={24} />
                )}
              </div>
              
              <div style={{ flex: 1 }}>
                <input type="file" accept="image/*" ref={fileInputRef} onChange={handleImageUpload} style={{ display: 'none' }} />
                <button type="button" className="btn-ghost" onClick={() => fileInputRef.current?.click()} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
                  <Upload size={16} /> Upload Photo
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
                    padding: '0.5rem',
                    cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                  }}
                >
                  {item.icon}
                </button>
              ))}
            </div>
          </div>
          
          <button type="submit" className="btn-primary" disabled={registerMutation.isPending} style={{ marginTop: '1rem', display: 'flex', justifyContent: 'center' }}>
            {registerMutation.isPending ? <Loader2 size={18} className={styles.spinner} /> : 'Create Account'}
          </button>
        </form>
        
        <p style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.9rem', color: 'var(--text-2)' }}>
          Already have an account? <Link to="/login" style={{ color: 'var(--accent)', textDecoration: 'none' }}>Login</Link>
        </p>
      </div>
    </div>
  );
};

export const Route = createFileRoute('/register')({
  component: RegisterPage,
});
