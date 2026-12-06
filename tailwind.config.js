// Run `npm run css` after using a class that isn't in tw.css yet.
module.exports = {
  content: ['*.html', '*.js'],
  plugins: [require('daisyui')],
  daisyui: { themes: ['retro'], logs: false },
};
