# ProfileAvatar Component

## Overview

The `ProfileAvatar` component is a reusable React component that displays user profile images with comprehensive error handling, loading states, and fallback functionality. It's designed to handle profile images stored in Cloudflare R2 storage while providing a seamless user experience even when images fail to load.

## Features

✅ **Automatic Fallback**: Displays user initials when image URL is missing or fails to load  
✅ **Loading States**: Shows skeleton animation while images are loading  
✅ **Error Handling**: Gracefully handles image load failures with `onError` event  
✅ **Size Variants**: Three predefined sizes (small, medium, large)  
✅ **Responsive Design**: Adapts to mobile, tablet, and desktop viewports  
✅ **Accessibility**: Includes proper ARIA attributes and semantic HTML  
✅ **Performance**: Uses lazy loading for off-screen images  
✅ **Flexible Props**: Supports both `fullName` and `name` props for compatibility

## Installation

The component is located at `src/components/ProfileAvatar.jsx` and requires the accompanying CSS file `src/components/ProfileAvatar.css`.

```jsx
import ProfileAvatar from './components/ProfileAvatar'
```

## Props

| Prop | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `photoUrl` | string | - | No | URL of the profile image (Cloudflare R2 URL or any valid image URL) |
| `fullName` | string | - | No | Full name of the user for generating initials |
| `name` | string | - | No | Alias for `fullName` (for backward compatibility) |
| `size` | 'small' \| 'medium' \| 'large' | 'medium' | No | Size variant of the avatar |
| `alt` | string | 'Profile avatar' | No | Alt text for the image (accessibility) |

## Size Variants

| Size | Desktop | Tablet (≤768px) | Mobile (≤480px) |
|------|---------|-----------------|-----------------|
| **small** | 50px × 50px | 50px × 50px | 50px × 50px |
| **medium** | 100px × 100px | 100px × 100px | 80px × 80px |
| **large** | 150px × 150px | 120px × 120px | 100px × 100px |

## Usage Examples

### Basic Usage with Image URL

```jsx
<ProfileAvatar
  photoUrl="https://pub-xxx.r2.dev/avatars/user-123.jpg"
  fullName="John Doe"
  size="medium"
/>
```

### Initials Fallback (No Image URL)

```jsx
<ProfileAvatar
  fullName="Jane Smith"
  size="large"
/>
```
*Displays: "JS" in a gradient background*

### In a Dashboard Component

```jsx
import ProfileAvatar from '../components/ProfileAvatar'

function CaregiverDashboard() {
  const [caregiver, setCaregiver] = useState(null)

  useEffect(() => {
    // Load caregiver data...
  }, [])

  if (!caregiver) return <div>Loading...</div>

  return (
    <div className="dashboard">
      <div className="profile-header">
        <ProfileAvatar
          photoUrl={caregiver.photoUrl}
          fullName={`${caregiver.firstName} ${caregiver.lastName}`}
          size="large"
          alt={`${caregiver.firstName} ${caregiver.lastName}'s profile picture`}
        />
        <div className="profile-info">
          <h1>{caregiver.firstName} {caregiver.lastName}</h1>
          <p>{caregiver.email}</p>
        </div>
      </div>
    </div>
  )
}
```

### With Agency Logo

```jsx
<ProfileAvatar
  photoUrl={agency.logoUrl}
  fullName={agency.name}
  size="medium"
  alt={`${agency.name} logo`}
/>
```

### All Size Variants

```jsx
<div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
  <ProfileAvatar 
    photoUrl={user.photoUrl}
    fullName={user.name}
    size="small"
  />
  <ProfileAvatar 
    photoUrl={user.photoUrl}
    fullName={user.name}
    size="medium"
  />
  <ProfileAvatar 
    photoUrl={user.photoUrl}
    fullName={user.name}
    size="large"
  />
</div>
```

## Behavior

### Image Loading Flow

1. **Initial State**: If `photoUrl` is provided, component shows loading skeleton
2. **Loading**: Displays shimmer animation while image loads
3. **Success**: Image fades in smoothly when loaded
4. **Error**: Falls back to initials display if image fails to load

### Initials Generation Logic

```javascript
// Two or more words: First letter of first + last word
"John Doe" → "JD"
"Alice Mary Johnson" → "AJ"

// Single word: First two letters
"Alice" → "AL"
"X" → "X"

// Empty/Invalid: Default fallback
"" → "U"
null → "U"
```

### Error Handling

- Image load errors are logged to console with warning message
- Component automatically switches to initials view on error
- User experience remains seamless (no broken image icons)

## Styling

The component uses CSS custom properties from the global stylesheet for consistency:

- **Background Gradient**: Purple gradient (`#667eea` to `#764ba2`)
- **Text Color**: White (`#ffffff`)
- **Font Weight**: 700 (Bold)
- **Border Radius**: 50% (Perfect circle)

### Customizing Styles

To customize the gradient background, modify `ProfileAvatar.css`:

```css
.profile-avatar {
  background: linear-gradient(135deg, #0F4C81 0%, #2EAF8F 100%);
  /* Or use your brand colors */
}
```

## Accessibility

The component follows accessibility best practices:

- Uses semantic `role="img"` attribute
- Provides meaningful `aria-label` via `alt` prop
- Skeleton animation marked with `aria-hidden="true"`
- High contrast ratio for initials text

### Screen Reader Behavior

```jsx
<ProfileAvatar
  photoUrl="https://example.com/avatar.jpg"
  fullName="John Doe"
  alt="John Doe's profile picture"
/>
```

Screen reader announces: "John Doe's profile picture"

## Performance Considerations

- **Lazy Loading**: Images use `loading="lazy"` attribute
- **State Management**: Minimal re-renders with focused state updates
- **CSS Animations**: GPU-accelerated transforms for smooth animations
- **Image Optimization**: Works with optimized R2 URLs

## Testing

A comprehensive test file is available at `src/components/ProfileAvatar.test.jsx` that covers:

- ✓ Initials fallback when photoUrl is empty
- ✓ Initials fallback on image load error
- ✓ Loading state display during image load
- ✓ Size variants render correctly
- ✓ Edge cases (single character, empty name, multiple words)
- ✓ Accessibility attributes
- ✓ Responsive behavior

### Manual Testing

To manually test the component:

1. Import `ProfileAvatarTestCases` from `ProfileAvatar.test.jsx`
2. Add a test route in your application
3. Navigate to the test route to verify all scenarios

## Browser Compatibility

- ✅ Chrome (latest)
- ✅ Firefox (latest)
- ✅ Safari (latest)
- ✅ Edge (latest)
- ✅ Mobile browsers (iOS Safari, Chrome Mobile)

## Common Issues & Solutions

### Issue: Image doesn't load from R2 URL

**Cause**: CORS configuration or invalid URL  
**Solution**: Verify R2 bucket CORS settings allow GET requests from your domain

```
Allowed Origins: https://yourdomain.com
Allowed Methods: GET, HEAD
```

### Issue: Initials not showing correctly

**Cause**: Invalid name format  
**Solution**: Ensure `fullName` or `name` prop is a string with at least one character

### Issue: Avatar appears too small on mobile

**Cause**: Browser zoom or viewport settings  
**Solution**: Component is responsive and adapts automatically. Check CSS media queries.

### Issue: Loading state never ends

**Cause**: Image URL is unreachable but doesn't trigger error  
**Solution**: Component will timeout and show initials after browser timeout

## Integration with Existing Code

The component is already integrated with:

- ✅ ProfileImagePreview component (for edit forms)
- 🔄 CaregiverDashboard (pending integration in Task 8.1)
- 🔄 AgencyDashboard (pending integration in Task 8.2)

## Related Components

- **ProfileImagePreview**: Used in edit forms for image upload preview
- **CaregiverProfileEdit**: Form component that uploads images to R2
- **AgencyProfileEdit**: Form component for agency logo uploads

## Migration Guide

### Replacing existing avatar implementation:

**Before:**
```jsx
{profile.photoUrl ? (
  <img src={profile.photoUrl} alt="Avatar" />
) : (
  <div className="avatar-placeholder">
    {profile.firstName[0]}{profile.lastName[0]}
  </div>
)}
```

**After:**
```jsx
<ProfileAvatar
  photoUrl={profile.photoUrl}
  fullName={`${profile.firstName} ${profile.lastName}`}
  size="medium"
  alt={`${profile.firstName} ${profile.lastName}'s avatar`}
/>
```

## Contributing

When modifying this component:

1. Maintain backward compatibility with existing `name` prop
2. Preserve all error handling logic
3. Test on multiple screen sizes
4. Update this README with any new features
5. Run build to ensure no errors: `npm run build`

## License

Part of The Care Integrity Project  
© 2024 All Rights Reserved

---

**Component Status**: ✅ Production Ready  
**Last Updated**: Task 6.1 Implementation  
**Version**: 1.0.0
