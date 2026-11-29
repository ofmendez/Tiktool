## 1. Progress Bar Hit Area & Tooltip

- [x] 1.1 Refactor `ProgressBar.jsx`: wrap visual bar in a transparent container with `py-2.5` for expanded hit area
- [x] 1.2 Add `onMouseMove` handler to calculate hover time and show tooltip
- [x] 1.3 Add tooltip `div` with absolute positioning, clamped within container bounds
- [x] 1.4 Hide tooltip on `onMouseLeave`

## 2. Volume Slider Hit Area

- [x] 2.1 Refactor `VolumeControl.jsx`: wrap slider in a container with expanded hit area
- [x] 2.2 Keep the visual slider thin while the clickable area is larger

## 3. Button Hover Feedback

- [x] 3.1 Add hover scale effect to `PlayPauseButton.jsx` (`hover:scale-110`)
- [x] 3.2 Add hover scale effect to `VolumeControl.jsx` mute button
- [x] 3.3 Add hover scale effect to `FullscreenButton.jsx`

## 4. Verification

- [x] 4.1 Build succeeds with both env var values
- [x] 4.2 Progress bar clickable area is visually expanded but bar stays thin
- [x] 4.3 Time tooltip appears on hover and shows correct time
- [x] 4.4 Volume slider has larger hit area
- [x] 4.5 All buttons show hover feedback
