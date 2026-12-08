export function kpiTone(label) {
  const text = String(label).toLowerCase();
  if (/^total|^drivers on map|^requests$|^passengers$|^cities$|^roles$|^changes logged|^demo profiles|^sample feedback/.test(text)) return 'blue';
  if (/revenue|earnings|payout|commission|fare|average|avg |rate|performance|score|rating|handling time|resolution rate|driver earns|yellaride keeps/.test(text) && !/pending|due|delay|cancellation/.test(text)) return 'teal';
  if (/sos|safety alert|reject|cancel|delay|shortage|critical|urgent|expired|blocked|suspended|disabled|restricted|overdue|missed|late|supply gap|need an operator/.test(text)) return 'red';
  if (/available|verified|approved|completed|resolved|on time|surplus|^active$|active drivers|active passengers|assigned$|^online$|^done$|free to assign|on duty/.test(text) && !/unassigned|pending/.test(text)) return 'green';
  if (/pending|waiting|busy|arriving|awaiting driver upload|open (?!rides)|^open$|unassigned|no driver|not started|expir|watchlist|due|on break|starting/.test(text)) return 'orange';
  if (/ongoing|in progress|awaiting review|open rides|live rides|rides on the road|on a ride|responding|dispatch|scheduled|shared/.test(text)) return 'purple';
  return 'blue';
}
