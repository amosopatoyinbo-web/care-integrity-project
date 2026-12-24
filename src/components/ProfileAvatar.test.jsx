/**
 * Manual Test File for ProfileAvatar Component
 * 
 * This file can be imported into a test page to verify ProfileAvatar functionality.
 * To test manually, create a test route in your app that renders these test cases.
 */

import ProfileAvatar from './ProfileAvatar'

export function ProfileAvatarTestCases() {
  return (
    <div style={{ padding: '40px', background: '#f5f5f5' }}>
      <h1>ProfileAvatar Component Tests</h1>
      
      <section style={{ marginBottom: '40px' }}>
        <h2>Test 1: Initials Fallback (No Photo URL)</h2>
        <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
          <ProfileAvatar 
            fullName="John Doe" 
            size="small"
          />
          <ProfileAvatar 
            fullName="Jane Smith" 
            size="medium"
          />
          <ProfileAvatar 
            fullName="Alice Johnson" 
            size="large"
          />
        </div>
        <p>✓ Should display initials: JD, JS, AJ</p>
      </section>

      <section style={{ marginBottom: '40px' }}>
        <h2>Test 2: Valid Image URL</h2>
        <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
          <ProfileAvatar 
            photoUrl="https://via.placeholder.com/150/0F4C81/FFFFFF?text=Avatar"
            fullName="John Doe"
            size="small"
          />
          <ProfileAvatar 
            photoUrl="https://via.placeholder.com/150/2EAF8F/FFFFFF?text=Profile"
            fullName="Jane Smith"
            size="medium"
          />
          <ProfileAvatar 
            photoUrl="https://via.placeholder.com/150/D4AF37/FFFFFF?text=User"
            fullName="Alice Johnson"
            size="large"
          />
        </div>
        <p>✓ Should display images with loading state</p>
      </section>

      <section style={{ marginBottom: '40px' }}>
        <h2>Test 3: Error Handling (Invalid URL)</h2>
        <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
          <ProfileAvatar 
            photoUrl="https://invalid-url-that-will-fail.test/image.jpg"
            fullName="Error User"
            size="small"
          />
          <ProfileAvatar 
            photoUrl="https://example.com/nonexistent.jpg"
            fullName="Fallback Test"
            size="medium"
          />
          <ProfileAvatar 
            photoUrl="broken-url"
            fullName="Invalid URL"
            size="large"
          />
        </div>
        <p>✓ Should fall back to initials: EU, FT, IU</p>
        <p>✓ Check console for error warnings</p>
      </section>

      <section style={{ marginBottom: '40px' }}>
        <h2>Test 4: Edge Cases</h2>
        <div style={{ display: 'flex', gap: '20px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div>
            <ProfileAvatar 
              fullName="X" 
              size="medium"
            />
            <p>Single character: X</p>
          </div>
          <div>
            <ProfileAvatar 
              fullName="" 
              size="medium"
            />
            <p>Empty name: U (default)</p>
          </div>
          <div>
            <ProfileAvatar 
              fullName="Multiple Word Name Test" 
              size="medium"
            />
            <p>Multiple words: MT (first + last)</p>
          </div>
          <div>
            <ProfileAvatar 
              name="Legacy Name Prop" 
              size="medium"
            />
            <p>Legacy 'name' prop: LP</p>
          </div>
        </div>
      </section>

      <section style={{ marginBottom: '40px' }}>
        <h2>Test 5: Size Variants</h2>
        <div style={{ display: 'flex', gap: '20px', alignItems: 'flex-end' }}>
          <div>
            <ProfileAvatar 
              fullName="Small Avatar" 
              size="small"
            />
            <p>50px × 50px</p>
          </div>
          <div>
            <ProfileAvatar 
              fullName="Medium Avatar" 
              size="medium"
            />
            <p>100px × 100px</p>
          </div>
          <div>
            <ProfileAvatar 
              fullName="Large Avatar" 
              size="large"
            />
            <p>150px × 150px</p>
          </div>
        </div>
      </section>

      <section style={{ marginBottom: '40px' }}>
        <h2>Test 6: Accessibility</h2>
        <ProfileAvatar 
          photoUrl="https://via.placeholder.com/150"
          fullName="Accessible User"
          size="medium"
          alt="Profile picture of Accessible User"
        />
        <p>✓ Should have role="img" and proper aria-label</p>
        <p>✓ Inspect element to verify accessibility attributes</p>
      </section>

      <section style={{ marginBottom: '40px' }}>
        <h2>Test 7: Responsive Behavior</h2>
        <p>Resize browser window to test responsive breakpoints:</p>
        <ul>
          <li>Desktop (&gt;768px): Full sizes</li>
          <li>Tablet (≤768px): Large avatars scale to 120px</li>
          <li>Mobile (≤480px): Medium avatars scale to 80px, Large to 100px</li>
        </ul>
        <div style={{ display: 'flex', gap: '20px' }}>
          <ProfileAvatar 
            fullName="Responsive Test" 
            size="large"
          />
        </div>
      </section>

      <section>
        <h2>Test Summary</h2>
        <ul style={{ lineHeight: '1.8' }}>
          <li>✓ Initials fallback when photoUrl is missing</li>
          <li>✓ Initials fallback on image load error</li>
          <li>✓ Loading state with skeleton animation</li>
          <li>✓ Error handling with onError event</li>
          <li>✓ Size variants: small (50px), medium (100px), large (150px)</li>
          <li>✓ Proper initials extraction (first + last name)</li>
          <li>✓ Gradient background for initials</li>
          <li>✓ Circular avatar shape</li>
          <li>✓ Responsive design with breakpoints</li>
          <li>✓ Accessibility attributes</li>
          <li>✓ Support for both 'fullName' and 'name' props</li>
        </ul>
      </section>
    </div>
  )
}

/**
 * Integration Test Example
 * 
 * Example usage in a dashboard:
 * 
 * import ProfileAvatar from './components/ProfileAvatar'
 * 
 * function CaregiverDashboard() {
 *   const caregiver = {
 *     photoUrl: 'https://pub-xxx.r2.dev/avatars/caregiver-123.jpg',
 *     firstName: 'John',
 *     lastName: 'Doe'
 *   }
 * 
 *   return (
 *     <div>
 *       <ProfileAvatar
 *         photoUrl={caregiver.photoUrl}
 *         fullName={`${caregiver.firstName} ${caregiver.lastName}`}
 *         size="large"
 *         alt={`${caregiver.firstName} ${caregiver.lastName}'s profile picture`}
 *       />
 *     </div>
 *   )
 * }
 */
