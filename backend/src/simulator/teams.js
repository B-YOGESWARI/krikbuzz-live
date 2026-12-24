// Fictional squads (no real players). Batting order 1-11; the last five bowl.
export const TEAMS = {
  'Hyderabad Hawks': {
    short: 'HYD',
    players: ['Karthik Reddy', 'Sai Teja', 'Abhinav Rao', 'Manoj Varma', 'Rahul Goud', 'Srikar Naidu',
      'Vamsi Krishna', 'Tarun Chowdary', 'Akhil Yadav', 'Praveen Kumar', 'Naveen Babu'],
  },
  'Mumbai Mavericks': {
    short: 'MUM',
    players: ['Arjun Mehta', 'Rohan Kulkarni', 'Vikram Desai', 'Kabir Shah', 'Aditya Rao', 'Ishaan Patil',
      'Nikhil Joshi', 'Siddharth Iyer', 'Pranav Nair', 'Harsh Bhatt', 'Yash Pawar'],
  },
  'Bengaluru Blasters': {
    short: 'BLR',
    players: ['Chetan Gowda', 'Darshan Hegde', 'Kiran Shetty', 'Manjunath B', 'Pavan Rao', 'Ravi Prasad',
      'Suhas Bhat', 'Varun Acharya', 'Girish Nayak', 'Lokesh M', 'Anil Kamath'],
  },
  'Delhi Dashers': {
    short: 'DEL',
    players: ['Aman Khanna', 'Kunal Arora', 'Mohit Sethi', 'Rajat Malhotra', 'Sahil Bajaj', 'Tushar Kapoor',
      'Varun Chopra', 'Yuvraj Gill', 'Dev Bhatia', 'Lakshay Ahuja', 'Neeraj Sood'],
  },
};

export const DEFAULT_TEAM_A = 'Hyderabad Hawks';
export const DEFAULT_TEAM_B = 'Mumbai Mavericks';

export function roleFor(index) {
  if (index === 0 || index === 1) return 'opener';
  if (index <= 5) return 'batter';
  if (index === 6) return 'allrounder';
  return 'bowler';
}
