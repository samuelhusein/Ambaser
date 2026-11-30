// The app passes the profiles in the address and watches for the navigation a choice starts.
for (const { id, name, color } of JSON.parse(new URLSearchParams(location.search).get('profiles'))) {
  const avatar = document.createElement('span');
  avatar.className = `avatar ${color}`;
  avatar.textContent = [...name][0]?.toUpperCase() ?? '';
  avatar.ariaHidden = 'true';
  const label = document.createElement('span');
  label.className = 'name';
  label.textContent = name;
  const button = document.createElement('button');
  button.append(avatar, label);
  button.addEventListener('click', () => (location.href = `mybrowser://choose-profile/${id}`));
  document.getElementById('profiles').append(button);
}
document.querySelector('button').focus();
