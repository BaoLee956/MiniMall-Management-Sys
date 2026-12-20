import os from 'os';

// Địa chỉ IPv4 trong mạng LAN của máy chủ, để điện thoại của khách quét QR mở được trang sandbox.
// Ưu tiên card Wi-Fi/Ethernet thật, card ảo (WSL, Docker, VM...) xếp cuối.
export const getLanAddresses = () => {
  const candidates = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const iface of list || []) {
      if (iface.family !== 'IPv4' || iface.internal) continue;
      const isVirtual = /vEthernet|WSL|VirtualBox|VMware|Hyper-V|Docker|Loopback/i.test(name);
      candidates.push({
        address: iface.address,
        priority: isVirtual ? 2 : /wi-?fi|wlan|ethernet/i.test(name) ? 0 : 1,
      });
    }
  }
  candidates.sort((a, b) => a.priority - b.priority);
  return { lanIp: candidates[0]?.address || '', lanIps: candidates.map((c) => c.address) };
};
