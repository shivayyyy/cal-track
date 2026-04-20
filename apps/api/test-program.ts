import axios from 'axios';

async function main() {
  try {
    const res = await axios.get('http://localhost:4000/v1/programs/9b1d96b8-622c-4198-808b-9f479614ebaa');
    console.log("Status:", res.status);
    console.log("Routines length:", res.data.data?.routines?.length);
    console.log("Exercises in first routine:", res.data.data?.routines?.[0]?.exercises?.length);
  } catch(e) {
    console.error(e.message);
  }
}

main();
